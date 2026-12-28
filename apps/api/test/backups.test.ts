/** Sauvegardes : API complète contre une vraie base et un faux GitHub. Ignoré sans DATABASE_URL. */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { createApp } from '../src/app.factory';
import { AuthService } from '../src/modules/auth/auth.service';
import { parseArtifact } from '../src/modules/backups/backups.service';
import { PrismaService } from '../src/common/prisma/prisma.service';

test('noms des fichiers de sauvegarde', () => {
  assert.deepEqual(parseArtifact('kheddar-2026-12-28-14h52'), { name: 'kheddar-2026-12-28-14h52', format: 'dump' });
  assert.equal(parseArtifact('sql-kheddar-2026-12-28-14h52')?.format, 'sql');
  assert.equal(parseArtifact('excel-kheddar-2026-12-28-14h52')?.format, 'xlsx');
  for (const bad of ['autre', 'csv-kheddar-2026-12-28-14h52', 'kheddar-2026-12-28-14h52/../x']) assert.equal(parseArtifact(bad), null);
});

describe('page Sauvegardes', { skip: !process.env.DATABASE_URL && 'DATABASE_URL absent' }, () => {
  let app: INestApplication;
  let fake: Server;
  let base: string;
  let admin: { id: string; phone: string };
  let tokens: { admin: string; noMfa: string; client: string };
  const calls: string[] = [];
  let auth: string | undefined;
  let runs: any[] = [];
  let reply = 200;
  const ZIP = Buffer.from('PK-archive-chiffree');
  const run = (id: number, status: string, conclusion: string | null, event = 'schedule') => ({ id, status, conclusion, event, created_at: '2026-12-28T14:52:35Z' });
  const artifact = (id: number, name: string, runId: number, expired = false) => ({ id, name, size_in_bytes: 1000 + id, expired, expires_at: '2027-01-27T14:53:19Z', workflow_run: { id: runId } });
  const artifacts = [
    artifact(11, 'kheddar-2026-12-28-14h52', 1), artifact(12, 'sql-kheddar-2026-12-28-14h52', 1), artifact(13, 'excel-kheddar-2026-12-28-14h52', 1),
    artifact(14, 'journal-interne', 1), artifact(21, 'kheddar-2026-12-01-02h17', 2, true),
  ];

  const call = async (method: string, path: string, token = tokens.admin) => {
    const res = await fetch(`${base}/v1/admin/backups${path}`, { method, headers: { authorization: `Bearer ${token}` } });
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, buf, type: res.headers.get('content-type'), body: (() => { try { return JSON.parse(buf.toString()); } catch { return null; } })() };
  };
  const events = () => app.get(PrismaService).backupEvent.findMany({ where: { actorId: admin.id }, orderBy: { createdAt: 'asc' } });

  before(async () => {
    fake = createServer((req, res) => {
      const path = req.url!.replace('/repos/test/sauvegardes/actions/', '');
      calls.push(`${req.method} ${path}`);
      auth = req.headers.authorization;
      const json = (body: unknown, status = 200) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
      if (reply !== 200) return json({ message: 'secret-interne' }, reply);
      if (path.endsWith('/dispatches')) { res.writeHead(204); return res.end(); }
      if (path.includes('/runs?')) return json({ workflow_runs: runs });
      if (path.startsWith('artifacts?')) return json({ artifacts: path.endsWith('&page=1') ? artifacts : [] });
      if (path.endsWith('/zip')) { res.writeHead(302, { location: '/fichier' }); return res.end(); }
      if (req.url === '/fichier') { res.writeHead(200); return res.end(ZIP); }
      const found = artifacts.find((a) => path === `artifacts/${a.id}`);
      return found ? json(found) : json({}, 404);
    });
    await new Promise<void>((r) => fake.listen(0, r));
    Object.assign(process.env, { BACKUP_GITHUB_API: `http://localhost:${(fake.address() as AddressInfo).port}`, BACKUP_GITHUB_REPO: 'test/sauvegardes', BACKUP_GITHUB_TOKEN: 'cle-test' });
    app = await createApp();
    await app.listen(0);
    base = (await app.getUrl()).replace('[::1]', 'localhost');
    const user = (roles: any[]) => app.get(PrismaService).user.create({ data: { phone: `+2126${String(randomInt(0, 1e8)).padStart(8, '0')}`, roles, totpEnabledAt: new Date() } });
    const [a, c] = [await user(['ADMIN']), await user(['CUSTOMER'])];
    admin = a;
    const sign = (u: any, mfa: boolean) => app.get(AuthService).sign(u, mfa);
    tokens = { admin: await sign(a, true), noMfa: await sign(a, false), client: await sign(c, true) };
  });
  after(async () => { await app?.close(); fake?.close(); });

  test('réservé à un administrateur avec double authentification', async () => {
    for (const [method, path] of [['GET', ''], ['POST', ''], ['GET', '/files/11']]) {
      assert.equal((await call(method, path, tokens.client)).status, 403);
      assert.equal((await call(method, path, tokens.noMfa)).body.code, 'MFA_REQUIRED');
    }
    assert.deepEqual(calls, []);
  });

  test('liste : état, formats, fichiers expirés ou étrangers écartés', async () => {
    runs = [run(3, 'in_progress', null, 'workflow_dispatch'), run(1, 'completed', 'success'), run(2, 'completed', 'failure')];
    const { body } = await call('GET', '');
    assert.equal(auth, 'Bearer cle-test');
    assert.deepEqual(body.items.map((i: any) => [i.id, i.status, i.manual, i.files.map((f: any) => f.name)]), [
      [3, 'RUNNING', true, []],
      [1, 'OK', false, ['kheddar-2026-12-28-14h52.dump', 'kheddar-2026-12-28-14h52.sql', 'kheddar-2026-12-28-14h52.xlsx']],
      [2, 'FAILED', false, []],
    ]);
  });

  test('lancement : un seul à la fois, inscrit au journal', async () => {
    assert.equal((await call('POST', '')).body.code, 'BACKUP_RUNNING');
    assert.equal((await events()).length, 0);
    runs = [run(1, 'completed', 'success')];
    assert.equal((await call('POST', '')).status, 202);
    assert.ok(calls.includes('POST workflows/sauvegarde.yml/dispatches'));
    assert.deepEqual((await events()).map((e) => e.action), ['STARTED']);
  });

  test('téléchargement : fichier transmis tel quel et inscrit au journal', async () => {
    const r = await call('GET', '/files/13');
    assert.equal(r.status, 200);
    assert.equal(r.type, 'application/zip');
    assert.deepEqual(r.buf, ZIP);
    assert.deepEqual((await events()).map((e) => e.file), [null, 'kheddar-2026-12-28-14h52.xlsx']);
    assert.equal((await call('GET', '')).body.events[0].actor.phone, admin.phone);
    // Ni fichier étranger, ni fichier expiré, ni identifiant fantaisiste.
    assert.equal((await call('GET', '/files/14')).status, 404);
    assert.equal((await call('GET', '/files/21')).status, 404);
    assert.equal((await call('GET', '/files/..%2F..%2Fx')).status, 400);
    assert.equal((await events()).length, 2);
  });

  test('erreurs GitHub expliquées, sans fuite de la réponse', async () => {
    for (const [status, code] of [[401, 'BACKUP_TOKEN_EXPIRED'], [403, 'BACKUP_TOKEN_RIGHTS'], [500, 'BACKUP_GITHUB_DOWN']] as const) {
      reply = status;
      const r = await call('GET', '');
      assert.deepEqual([r.status, r.body.code], [502, code]);
      assert.ok(!r.buf.toString().includes('secret-interne'));
    }
    reply = 200;
    delete process.env.BACKUP_GITHUB_TOKEN;
    assert.equal((await call('GET', '')).body.configured, false);
    assert.equal((await call('POST', '')).body.code, 'BACKUP_NOT_CONFIGURED');
  });
});
