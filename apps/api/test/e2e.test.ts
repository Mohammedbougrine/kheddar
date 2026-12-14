/**
 * Parcours complet contre une vraie base (DATABASE_URL), ignoré sinon.
 * OTP -> JWT -> dossier commerçant -> soumission -> revue admin -> approbation -> rôle MERCHANT.
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { SMS_PROVIDER, type SmsProvider } from '../src/modules/auth/sms.provider';
import { PrismaService } from '../src/common/prisma/prisma.service';

const enabled = !!process.env.DATABASE_URL;

class CaptureSms implements SmsProvider {
  last = new Map<string, string>();
  async send(phone: string, text: string) {
    this.last.set(phone, text.match(/\d{6}/)![0]);
  }
}

describe('API e2e', { skip: !enabled && 'DATABASE_URL absent' }, () => {
  let app: INestApplication;
  let base: string;
  const sms = new CaptureSms();
  const rnd = () => `+2126${String(randomInt(0, 1e8)).padStart(8, '0')}`;

  async function call(method: string, path: string, body?: unknown, token?: string) {
    const res = await fetch(`${base}/v1${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: (await res.json().catch(() => null)) as any };
  }

  async function login(phone: string) {
    assert.equal((await call('POST', '/auth/otp/request', { phone })).status, 200);
    const r = await call('POST', '/auth/otp/verify', { phone, code: sms.last.get(phone) });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return r.body.accessToken as string;
  }

  before(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(SMS_PROVIDER).useValue(sms).compile();
    app = mod.createNestApplication();
    app.setGlobalPrefix('v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.listen(0);
    base = await app.getUrl();
    base = base.replace('[::1]', 'localhost');
  });
  after(async () => app?.close());

  test('santé et accès protégé', async () => {
    assert.equal((await call('GET', '/health')).body.db, 'ok');
    assert.equal((await call('GET', '/auth/me')).status, 401);
  });

  test('OTP : mauvais code refusé, limite de renvoi', async () => {
    const phone = rnd();
    await call('POST', '/auth/otp/request', { phone });
    assert.equal((await call('POST', '/auth/otp/verify', { phone, code: '000000' === sms.last.get(phone) ? '111111' : '000000' })).status, 401);
    assert.equal((await call('POST', '/auth/otp/request', { phone })).status, 429);
  });

  test('dossier commerçant jusqu’à l’approbation', async () => {
    const merchantToken = await login(rnd());
    const adminPhone = rnd();
    const adminToken0 = await login(adminPhone);
    const prisma = app.get(PrismaService);
    await prisma.user.update({ where: { phone: adminPhone }, data: { roles: ['ADMIN'] } });
    const adminToken = (await call('POST', '/auth/refresh', undefined, adminToken0)).body.accessToken;

    const created = await call('POST', '/partner-applications', { kind: 'MERCHANT', payload: { legalName: 'Épicerie Test SARL' } }, merchantToken);
    assert.equal(created.status, 201);
    const id = created.body.id;

    const incomplete = await call('POST', `/partner-applications/${id}/transition`, { to: 'SUBMITTED' }, merchantToken);
    assert.equal(incomplete.status, 400);

    await call('PATCH', `/partner-applications/${id}`, {
      payload: { legalName: 'Épicerie Test SARL', displayNameFr: 'Épicerie Test', zone: 'RABAT', storeAddress: 'Agdal', contactName: 'Mohammed' },
    }, merchantToken);
    assert.equal((await call('POST', `/partner-applications/${id}/transition`, { to: 'SUBMITTED' }, merchantToken)).status, 201);

    // Le demandeur ne peut pas s'approuver lui-même ; la file admin est réservée.
    assert.equal((await call('POST', `/partner-applications/${id}/transition`, { to: 'UNDER_REVIEW' }, merchantToken)).status, 403);
    assert.equal((await call('GET', '/partner-applications', undefined, merchantToken)).status, 403);

    assert.equal((await call('POST', `/partner-applications/${id}/transition`, { to: 'UNDER_REVIEW' }, adminToken)).status, 201);
    assert.equal((await call('POST', `/partner-applications/${id}/transition`, { to: 'REJECTED' }, adminToken)).status, 400);
    const approved = await call('POST', `/partner-applications/${id}/transition`, { to: 'APPROVED' }, adminToken);
    assert.equal(approved.body.status, 'APPROVED');
    assert.ok(approved.body.merchantId);

    const refreshed = await call('POST', '/auth/refresh', undefined, merchantToken);
    assert.deepEqual(refreshed.body.user.roles.sort(), ['CUSTOMER', 'MERCHANT']);
    const me = await call('GET', '/auth/me', undefined, refreshed.body.accessToken);
    assert.equal(me.body.merchantMemberships[0].merchant.active, true);

    const full = await call('GET', `/partner-applications/${id}`, undefined, adminToken);
    assert.deepEqual(full.body.events.map((e: any) => e.toStatus), ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED']);

    await call('POST', `/partner-applications/${id}/transition`, { to: 'SUSPENDED', note: 'Contrôle qualité' }, adminToken);
    const me2 = await call('GET', '/auth/me', undefined, refreshed.body.accessToken);
    assert.equal(me2.body.merchantMemberships[0].merchant.active, false);
  });
});
