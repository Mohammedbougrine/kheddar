import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';

export interface Run { id: number; status: string; conclusion: string | null; event: string; created_at: string }
export interface Artifact { id: number; name: string; size_in_bytes: number; expired: boolean; expires_at: string; workflow_run: { id: number } | null }

const repo = () => process.env.BACKUP_GITHUB_REPO || 'Mohammedbougrine/kheddar-sauvegardes';
const token = () => process.env.BACKUP_GITHUB_TOKEN?.trim();

export const backupsConfigured = () => !!token();

/** Appel au dépôt privé des sauvegardes. Les refus de GitHub deviennent des messages exploitables. */
export async function github(path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> {
  if (!token()) throw new ServiceUnavailableException({ code: 'BACKUP_NOT_CONFIGURED', message: 'La clé GitHub des sauvegardes n’est pas configurée' });
  let res: Response;
  try {
    res = await fetch(`${process.env.BACKUP_GITHUB_API ?? 'https://api.github.com'}/repos/${repo()}/${path}`, {
      method: init.method ?? 'GET',
      headers: {
        accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'kheddar-api',
        authorization: `Bearer ${token()}`,
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(25_000),
    });
  } catch {
    throw new BadGatewayException({ code: 'BACKUP_GITHUB_DOWN', message: 'GitHub ne répond pas, réessayez dans quelques minutes' });
  }
  if (res.ok) return res;
  await res.body?.cancel();
  console.error(`Sauvegardes : GitHub a répondu ${res.status} pour ${path}`);
  if (res.status === 401) throw new BadGatewayException({ code: 'BACKUP_TOKEN_EXPIRED', message: 'La clé GitHub des sauvegardes est expirée ou invalide' });
  if (res.status === 403 || res.status === 404) throw new BadGatewayException({ code: 'BACKUP_TOKEN_RIGHTS', message: 'La clé GitHub n’a pas accès aux sauvegardes (droit « Actions : Read and write » sur le dépôt kheddar-sauvegardes)' });
  throw new BadGatewayException({ code: 'BACKUP_GITHUB_DOWN', message: 'GitHub ne répond pas, réessayez dans quelques minutes' });
}
