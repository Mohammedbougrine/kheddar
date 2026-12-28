import { Readable } from 'node:stream';
import type { ReadableStream } from 'node:stream/web';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { AuthUser } from '../../common/auth/auth.types';
import { backupsConfigured, github, type Artifact, type Run } from './github';

/** Noms posés par .github/workflows/sauvegarde-base.yml : « kheddar-… », « sql-kheddar-… », « excel-kheddar-… ». */
const ARTIFACT = /^(sql-|excel-)?(kheddar-\d{4}-\d\d-\d\d-\d\dh\d\d)$/;
const FORMATS = { '': 'dump', 'sql-': 'sql', 'excel-': 'xlsx' } as const;
const WORKFLOW = 'actions/workflows/sauvegarde.yml';

export function parseArtifact(name: string) {
  const m = ARTIFACT.exec(name);
  return m && { name: m[2], format: FORMATS[(m[1] ?? '') as keyof typeof FORMATS] };
}

/**
 * Sauvegardes de la base, faites par GitHub dans un dépôt privé. L'API ne fait que relayer des fichiers chiffrés :
 * elle ne connaît pas la phrase secrète, le déchiffrement a lieu dans le navigateur de l'administrateur.
 */
@Injectable()
export class BackupsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const events = await this.prisma.backupEvent.findMany({
      select: { id: true, action: true, file: true, createdAt: true, actor: { select: { phone: true, fullName: true } } },
      orderBy: { createdAt: 'desc' }, take: 20,
    });
    if (!backupsConfigured()) return { configured: false, items: [], events };

    const json = async (path: string) => (await github(path)).json() as Promise<any>;
    const [runs, ...pages] = await Promise.all([json(`${WORKFLOW}/runs?per_page=100`), json('actions/artifacts?per_page=100&page=1'), json('actions/artifacts?per_page=100&page=2')]);
    const byRun = new Map<number, Artifact[]>();
    for (const a of pages.flatMap((p) => p.artifacts as Artifact[])) {
      if (!a.expired && a.workflow_run) byRun.set(a.workflow_run.id, [...(byRun.get(a.workflow_run.id) ?? []), a]);
    }
    const items = (runs.workflow_runs as Run[])
      .map((r) => ({
        id: r.id,
        status: r.status !== 'completed' ? 'RUNNING' : r.conclusion === 'success' ? 'OK' : 'FAILED',
        manual: r.event !== 'schedule',
        createdAt: r.created_at,
        files: (byRun.get(r.id) ?? []).flatMap((a) => {
          const p = parseArtifact(a.name);
          return p ? [{ id: a.id, format: p.format, name: `${p.name}.${p.format}`, size: a.size_in_bytes, expiresAt: a.expires_at }] : [];
        }),
      }))
      // Les anciennes exécutions sans fichier n'apportent plus rien, sauf les plus récentes (échecs à voir).
      .filter((b, i) => i < 5 || b.files.length > 0);
    return { configured: true, items, events };
  }

  async start(actor: AuthUser) {
    const { workflow_runs } = (await (await github(`${WORKFLOW}/runs?per_page=5`)).json()) as { workflow_runs: Run[] };
    if (workflow_runs.some((r) => r.status !== 'completed')) throw new ConflictException({ code: 'BACKUP_RUNNING', message: 'Une sauvegarde est déjà en cours' });
    await github(`${WORKFLOW}/dispatches`, { method: 'POST', body: { ref: 'main' } });
    await this.prisma.backupEvent.create({ data: { actorId: actor.sub, action: 'STARTED' } });
    return { started: true };
  }

  /** Archive zip contenant un fichier chiffré. Transmise en flux : la taille des réponses de Vercel est limitée à 4,5 Mo sinon. */
  async download(actor: AuthUser, id: number) {
    const artifact = (await (await github(`actions/artifacts/${id}`)).json()) as Artifact;
    const file = parseArtifact(artifact.name);
    if (!file || artifact.expired) throw new NotFoundException({ code: 'BACKUP_GONE', message: 'Cette sauvegarde n’existe plus' });
    const res = await github(`actions/artifacts/${id}/zip`);
    await this.prisma.backupEvent.create({ data: { actorId: actor.sub, action: 'DOWNLOADED', file: `${file.name}.${file.format}` } });
    return Readable.fromWeb(res.body as ReadableStream);
  }
}
