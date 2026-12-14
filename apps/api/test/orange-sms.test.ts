import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OrangeSmsProvider } from '../src/modules/auth/orange-sms.provider';

const cfg = { baseUrl: 'https://api.test', tokenUrl: 'https://api.test/oauth/v3/token', authHeader: 'Basic abc', senderAddress: '+2120000', senderName: 'KHEDDAR' };

function fakeHttp(responses: Array<{ status: number; body?: unknown }>) {
  const calls: Array<{ url: string; init: any }> = [];
  const http = (async (url: string, init: any) => {
    calls.push({ url, init });
    const r = responses.shift()!;
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status });
  }) as unknown as typeof fetch;
  return { http, calls };
}

test('Orange : jeton puis envoi au format OneAPI, jeton réutilisé', async () => {
  const { http, calls } = fakeHttp([{ status: 200, body: { access_token: 'T1', expires_in: 3600 } }, { status: 201, body: {} }, { status: 201, body: {} }]);
  const p = new OrangeSmsProvider(cfg, http);
  await p.send('+212612345678', 'code 123456');
  await p.send('+212612345679', 'code 654321');
  assert.equal(calls.length, 3);
  assert.equal(calls[0].init.headers.authorization, 'Basic abc');
  assert.equal(calls[0].init.body, 'grant_type=client_credentials');
  assert.equal(calls[1].url, 'https://api.test/smsmessaging/v1/outbound/tel%3A%2B2120000/requests');
  assert.equal(calls[1].init.headers.authorization, 'Bearer T1');
  const body = JSON.parse(calls[1].init.body).outboundSMSMessageRequest;
  assert.equal(body.address, 'tel:+212612345678');
  assert.equal(body.senderAddress, 'tel:+2120000');
  assert.equal(body.senderName, 'KHEDDAR');
  assert.equal(body.outboundSMSTextMessage.message, 'code 123456');
});

test('Orange : jeton expiré côté serveur (401) renouvelé une fois', async () => {
  const { http, calls } = fakeHttp([
    { status: 200, body: { access_token: 'T1' } }, { status: 401 },
    { status: 200, body: { access_token: 'T2' } }, { status: 201, body: {} },
  ]);
  await new OrangeSmsProvider(cfg, http).send('+212612345678', 'x');
  assert.equal(calls[3].init.headers.authorization, 'Bearer T2');
});

test('Orange : erreur remontée en 503, nom d’expéditeur validé', async () => {
  const { http } = fakeHttp([{ status: 200, body: { access_token: 'T1' } }, { status: 400, body: { requestError: {} } }]);
  await assert.rejects(new OrangeSmsProvider(cfg, http).send('+212612345678', 'x'), /indisponible/);
  assert.throws(() => new OrangeSmsProvider({ ...cfg, senderName: 'KHEDDAR-LIVRAISON' }));
});
