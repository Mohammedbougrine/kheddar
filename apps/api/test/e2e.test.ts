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
import { AuthService } from '../src/modules/auth/auth.service';
import { SMS_PROVIDER, type SmsProvider } from '../src/modules/auth/sms.provider';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { StorageService, type ObjectInfo } from '../src/common/storage/storage.service';
import { hotp, currentStep } from '../src/common/crypto/totp';

/** Stockage simulé : les objets « envoyés » sont déclarés à la main. */
class FakeStorage {
  objects = new Map<string, ObjectInfo>();
  async uploadUrl(key: string) { return `https://storage.test/${key}?signed`; }
  async downloadUrl(key: string) { return `https://storage.test/${key}?read`; }
  async head(key: string) { return this.objects.get(key) ?? null; }
}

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
  const storage = new FakeStorage();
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
    const mod = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(SMS_PROVIDER).useValue(sms)
      .overrideProvider(StorageService).useValue(storage).compile();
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
    const adminNoMfa = (await call('POST', '/auth/refresh', undefined, adminToken0)).body.accessToken;

    // Sans 2FA, le rôle ADMIN ne suffit pas.
    const blocked = await call('GET', '/partner-applications', undefined, adminNoMfa);
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.code, 'MFA_REQUIRED');
    const setup = await call('POST', '/auth/totp/setup', undefined, adminNoMfa);
    assert.match(setup.body.otpauthUrl, /^otpauth:\/\/totp\/KHEddAR/);
    assert.ok(decodeURIComponent(setup.body.otpauthUrl).includes(setup.body.account));
    const code = hotp(setup.body.secret, currentStep());
    const enabled = await call('POST', '/auth/totp/enable', { code }, adminNoMfa);
    assert.equal(enabled.status, 200);
    assert.equal(enabled.body.user.totpSecretEnc, undefined);
    assert.equal((await call('POST', '/auth/totp/verify', { code }, adminNoMfa)).status, 401, 'rejeu refusé');
    const adminToken = enabled.body.accessToken;
    assert.equal((await call('POST', '/auth/refresh', undefined, adminToken)).status, 200);

    const created = await call('POST', '/partner-applications', { kind: 'MERCHANT', payload: { legalName: 'Épicerie Test SARL' } }, merchantToken);
    assert.equal(created.status, 201);
    const id = created.body.id;

    const incomplete = await call('POST', `/partner-applications/${id}/transition`, { to: 'SUBMITTED' }, merchantToken);
    assert.equal(incomplete.status, 400);

    await call('PATCH', `/partner-applications/${id}`, {
      payload: { legalName: 'Épicerie Test SARL', displayNameFr: 'Épicerie Test', zone: 'RABAT', storeAddress: 'Agdal', contactName: 'Mohammed' },
    }, merchantToken);
    // Pièce justificative : lien d'envoi, refus si le fichier n'est pas dans le stockage, puis confirmation.
    const up = await call('POST', `/partner-applications/${id}/documents/upload-url`, { type: 'REGISTRE_COMMERCE', contentType: 'application/pdf', size: 1000 }, merchantToken);
    assert.equal(up.status, 201);
    assert.match(up.body.storageKey, new RegExp(`^applications/${id}/registre_commerce-.+\\.pdf$`));
    assert.equal((await call('POST', `/partner-applications/${id}/documents/upload-url`, { type: 'PHOTO', contentType: 'image/gif', size: 1000 }, merchantToken)).status, 400);
    assert.equal((await call('POST', `/partner-applications/${id}/documents`, { type: 'REGISTRE_COMMERCE', storageKey: up.body.storageKey }, merchantToken)).status, 400);
    storage.objects.set(up.body.storageKey, { contentType: 'application/pdf', size: 1000 });
    const doc = await call('POST', `/partner-applications/${id}/documents`, { type: 'REGISTRE_COMMERCE', storageKey: up.body.storageKey }, merchantToken);
    assert.equal(doc.status, 201);
    const otherToken = await login(rnd());
    assert.equal((await call('GET', `/partner-applications/${id}/documents/${doc.body.id}/download-url`, undefined, otherToken)).status, 403);

    assert.equal((await call('POST', `/partner-applications/${id}/transition`, { to: 'SUBMITTED' }, merchantToken)).status, 201);
    // Dossier soumis : plus de modification des pièces.
    assert.equal((await call('POST', `/partner-applications/${id}/documents/upload-url`, { type: 'PHOTO', contentType: 'image/png', size: 10 }, merchantToken)).status, 400);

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
    assert.equal(full.body.documents.length, 1);
    assert.equal((await call('GET', `/partner-applications/${id}/documents/${doc.body.id}/download-url`, undefined, adminToken)).status, 200);
    assert.deepEqual(full.body.events.map((e: any) => e.toStatus), ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED']);

    await call('POST', `/partner-applications/${id}/transition`, { to: 'SUSPENDED', note: 'Contrôle qualité' }, adminToken);
    const me2 = await call('GET', '/auth/me', undefined, refreshed.body.accessToken);
    assert.equal(me2.body.merchantMemberships[0].merchant.active, false);
  });
  test('commande complète : boutique -> local de Témara -> client, paiement à la livraison', async () => {
    const prisma = app.get(PrismaService);
    const cat = await prisma.category.upsert({ where: { slug: 'e2e-fruits' }, update: {}, create: { slug: 'e2e-fruits', nameFr: 'Fruits', nameAr: 'فواكه' } });
    const [merchantPhone, hubPhone, courierPhone, customerPhone, otherPhone] = [rnd(), rnd(), rnd(), rnd(), rnd()];
    const owner = await prisma.user.create({ data: { phone: merchantPhone, roles: ['MERCHANT'] } });
    const m = await prisma.merchant.create({ data: { legalName: 'E2E', displayNameFr: 'Primeur E2E', zone: 'TEMARA', active: true, members: { create: { userId: owner.id } } } });
    const other = await prisma.merchant.create({ data: { legalName: 'E2E2', displayNameFr: 'Autre', zone: 'RABAT', active: true } });
    const otherProduct = await prisma.product.create({ data: { merchantId: other.id, nameFr: 'Pain', priceCents: 200n } });
    await prisma.user.create({ data: { phone: hubPhone, roles: ['HUB'] } });
    const cu = await prisma.user.create({ data: { phone: courierPhone, roles: ['COURIER'] } });
    const courier = await prisma.courier.create({ data: { userId: cu.id, fleet: 'KHEDDAR', zone: 'TEMARA', active: true } });
    const [mt, ht, ct, cust, otherCust] = [await login(merchantPhone), await login(hubPhone), await login(courierPhone), await login(customerPhone), await login(otherPhone)];

    // Le commerçant crée son produit, visible au catalogue public.
    const p = await call('POST', '/merchant/products', { nameFr: 'Oranges', unit: 'kg', priceCents: 800, categoryId: cat.id, compareAtCents: 1000 }, mt);
    assert.equal(p.status, 201, JSON.stringify(p.body));
    const list = await call('GET', '/products?category=e2e-fruits');
    assert.ok(list.body.some((x: any) => x.id === p.body.id));
    assert.equal((await call('GET', '/categories')).status, 200);

    const order = { zone: 'RABAT', addressLine: '12 rue des Oudayas, Rabat', customerName: 'Client E2E', deliverySlot: '18:00-21:00' };
    // Règles : mono-commerçant, minimum de commande.
    assert.equal((await call('POST', '/orders', { ...order, items: [{ productId: p.body.id, quantity: 10 }, { productId: otherProduct.id, quantity: 1 }] }, cust)).body.code, 'MULTI_MERCHANT');
    assert.equal((await call('POST', '/orders', { ...order, items: [{ productId: p.body.id, quantity: 1 }] }, cust)).body.code, 'MIN_ORDER');

    const o = await call('POST', '/orders', { ...order, items: [{ productId: p.body.id, quantity: 10 }] }, cust);
    assert.equal(o.status, 201, JSON.stringify(o.body));
    assert.equal(o.body.subtotalCents, '8000');
    assert.equal(o.body.deliveryFeeCents, '1500');
    assert.equal(o.body.totalCents, '9500');
    const id = o.body.id;
    assert.equal((await call('GET', `/orders/${id}`, undefined, otherCust)).status, 404);

    // Le commerçant ne peut pas sauter d'étape.
    assert.equal((await call('POST', `/merchant/orders/${id}/status`, { to: 'IN_SHUTTLE' }, mt)).status, 409);
    for (const to of ['ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'IN_SHUTTLE']) {
      const r = await call('POST', `/merchant/orders/${id}/status`, { to }, mt);
      assert.equal(r.status, 201, `${to} ${JSON.stringify(r.body)}`);
    }
    // Le client ne peut plus annuler.
    assert.equal((await call('POST', `/orders/${id}/cancel`, undefined, cust)).status, 409);
    // Le local reçoit puis confie à un livreur KHEddAR.
    assert.equal((await call('GET', '/hub/orders', undefined, mt)).status, 403);
    assert.equal((await call('POST', `/hub/orders/${id}/receive`, undefined, ht)).body.status, 'AT_HUB');
    assert.equal((await call('POST', `/hub/orders/${id}/assign`, { courierId: courier.id }, ht)).body.status, 'OUT_FOR_DELIVERY');
    // Le livreur encaisse.
    const mine = await call('GET', '/courier/deliveries', undefined, ct);
    assert.ok(mine.body.some((x: any) => x.id === id));
    const d = await call('POST', `/courier/deliveries/${id}/delivered`, { collectedCents: 9500 }, ct);
    assert.equal(d.body.status, 'DELIVERED');
    assert.equal(d.body.paymentStatus, 'COLLECTED');
    // Remise des espèces au local.
    assert.equal((await call('POST', `/hub/orders/${id}/reconcile`, undefined, ht)).body.paymentStatus, 'RECONCILED');
    const final = await call('GET', `/orders/${id}`, undefined, cust);
    assert.deepEqual(final.body.events.map((e: any) => e.toStatus).slice(0, 8), ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'IN_SHUTTLE', 'AT_HUB', 'OUT_FOR_DELIVERY', 'DELIVERED']);
    const sum = await call('GET', '/merchant/summary', undefined, mt);
    assert.equal(sum.body.deliveredCount, 1);

    // Annulation client tant que la commande est en attente.
    const o2 = await call('POST', '/orders', { ...order, items: [{ productId: p.body.id, quantity: 7 }] }, cust);
    assert.equal((await call('POST', `/orders/${o2.body.id}/cancel`, undefined, cust)).body.status, 'CANCELLED');
  });

  test('prix : modification, historique, lot, back-office, commandes passées inchangées', async () => {
    const prisma = app.get(PrismaService);
    const [merchantPhone, adminPhone, customerPhone] = [rnd(), rnd(), rnd()];
    const owner = await prisma.user.create({ data: { phone: merchantPhone, roles: ['MERCHANT'] } });
    const m = await prisma.merchant.create({ data: { legalName: 'Prix', displayNameFr: 'Primeur Prix', zone: 'RABAT', active: true, members: { create: { userId: owner.id } } } });
    const other = await prisma.merchant.create({ data: { legalName: 'Prix 2', displayNameFr: 'Autre Prix', zone: 'RABAT', active: true } });
    const foreign = await prisma.product.create({ data: { merchantId: other.id, nameFr: 'Pain', priceCents: 200n } });
    await prisma.user.create({ data: { phone: adminPhone, roles: ['ADMIN'] } });
    const [mt, at0, cust] = [await login(merchantPhone), await login(adminPhone), await login(customerPhone)];
    const { secret } = (await call('POST', '/auth/totp/setup', undefined, at0)).body;
    const at = (await call('POST', '/auth/totp/enable', { code: hotp(secret, currentStep()) }, at0)).body.accessToken;

    const p = (await call('POST', '/merchant/products', { nameFr: 'Pommes', unit: 'kg', priceCents: 1000, compareAtCents: 1200 }, mt)).body;
    const url = `/merchant/products/${p.id}`;
    const order = { zone: 'RABAT', addressLine: '12 rue des Oudayas, Rabat', customerName: 'Client Prix' };
    const o = await call('POST', '/orders', { ...order, items: [{ productId: p.id, quantity: 10, unitPriceCents: 1000 }] }, cust);
    assert.equal(o.status, 201, JSON.stringify(o.body));

    // Prix barré incohérent refusé ; une hausse au-delà du prix barré le retire.
    assert.equal((await call('PATCH', url, { priceCents: 1100, compareAtCents: 1100 }, mt)).body.code, 'COMPARE_AT_TOO_LOW');
    const up = await call('PATCH', url, { priceCents: 1300 }, mt);
    assert.equal(up.body.priceCents, '1300');
    assert.equal(up.body.compareAtCents, null);
    // Une modification sans changement de prix n'est pas journalisée.
    await call('PATCH', url, { priceCents: 1300, nameFr: 'Pommes rouges' }, mt);

    // La commande passée garde son prix ; un panier à l'ancien prix est refusé avec le nouveau prix.
    const old = (await call('GET', `/orders/${o.body.id}`, undefined, cust)).body;
    assert.equal(old.items[0].unitPriceCents, '1000');
    assert.equal(old.subtotalCents, '10000');
    const stale = await call('POST', '/orders', { ...order, items: [{ productId: p.id, quantity: 10, unitPriceCents: 1000 }] }, cust);
    assert.equal(stale.status, 409);
    assert.equal(stale.body.code, 'PRICE_CHANGED');
    assert.deepEqual(stale.body.prices, [{ productId: p.id, priceCents: 1300 }]);

    // Lot : arrondi à 10 centimes, tout ou rien, jamais le produit d'un autre commerçant.
    assert.equal((await call('POST', '/merchant/prices/bulk', { productIds: [p.id, foreign.id], percent: 10 }, mt)).status, 404);
    assert.equal((await call('POST', '/merchant/prices/bulk', { productIds: [p.id], percent: 0 }, mt)).status, 400);
    assert.equal((await call('POST', '/merchant/prices/bulk', { productIds: [p.id], percent: -5 }, mt)).body.updated, 1);
    assert.equal((await call('GET', `/products/${p.id}`)).body.priceCents, '1240'); // 12,35 -> 12,40

    // Back-office : 2FA + motif obligatoires.
    assert.equal((await call('GET', '/admin/products', undefined, mt)).status, 403);
    assert.equal((await call('PATCH', `/admin/products/${p.id}/price`, { priceCents: 1500, note: 'Erreur' }, at0)).status, 403);
    assert.equal((await call('PATCH', `/admin/products/${p.id}/price`, { priceCents: 1500 }, at)).status, 400);
    assert.equal((await call('POST', '/admin/prices/bulk', { productIds: [p.id], percent: 10 }, at)).status, 400);
    assert.equal((await call('PATCH', `/admin/products/${p.id}/price`, { priceCents: 1500, note: 'Erreur de saisie' }, at)).body.priceCents, '1500');
    assert.equal((await call('POST', '/admin/prices/bulk', { productIds: [p.id, foreign.id], percent: 10, note: 'Hausse du marché' }, at)).body.updated, 2);
    // Sous le minimum pour un seul produit : rien ne change.
    assert.equal((await call('POST', '/admin/prices/bulk', { productIds: [p.id, foreign.id], percent: -80, note: 'Trop bas' }, at)).body.code, 'PRICE_OUT_OF_RANGE');
    const list = (await call('GET', `/admin/products?merchant=${m.id}&q=pommes`, undefined, at)).body;
    assert.equal(list.total, 1);
    assert.equal(list.items[0].priceCents, '1650');

    const h = (await call('GET', `${url}/prices`, undefined, mt)).body;
    assert.deepEqual(h.map((x: any) => [x.oldPriceCents, x.newPriceCents, x.actorRole, x.note]), [
      ['1500', '1650', 'ADMIN', 'Hausse du marché'], ['1240', '1500', 'ADMIN', 'Erreur de saisie'], ['1300', '1240', 'MERCHANT', null],
      ['1000', '1300', 'MERCHANT', null], [null, '1000', 'MERCHANT', null],
    ]);
    assert.equal((await call('GET', `/merchant/products/${foreign.id}/prices`, undefined, mt)).status, 404);
  });

  test('produits : ajout, modification et mise hors vente par KHEddAR', async () => {
    const prisma = app.get(PrismaService);
    const [adminPhone, ownerPhone, customerPhone] = [rnd(), rnd(), rnd()];
    const admin = await prisma.user.create({ data: { phone: adminPhone, roles: ['ADMIN'], totpEnabledAt: new Date() } });
    const at = await app.get(AuthService).sign(admin, true);
    const owner = await prisma.user.create({ data: { phone: ownerPhone, roles: ['MERCHANT'] } });
    const m = await prisma.merchant.create({ data: { legalName: 'Produits', displayNameFr: 'Primeur Produits', zone: 'RABAT', active: true, members: { create: { userId: owner.id } } } });
    const cat = await prisma.category.upsert({ where: { slug: 'e2e-produits' }, update: {}, create: { slug: 'e2e-produits', nameFr: 'Produits', nameAr: 'منتجات' } });
    const [mt, cust] = [await login(ownerPhone), await login(customerPhone)];
    const body = { merchantId: m.id, nameFr: ' Kiwis ', nameAr: 'كيوي', unit: 'kg', priceCents: 2000, categoryId: cat.id, descriptionFr: 'Mûrs' };

    // Réservé à l'administrateur validé par TOTP ; saisies refusées proprement.
    assert.equal((await call('POST', '/admin/products', body, mt)).status, 403);
    assert.equal((await call('POST', '/admin/products', body, await app.get(AuthService).sign(admin))).body.code, 'MFA_REQUIRED');
    for (const bad of [{ nameFr: '   ' }, { imageUrl: 'http://exemple.ma/a.jpg' }, { imageUrl: 'javascript:alert(1)' }, { merchantId: cat.id }, { categoryId: m.id }, { compareAtCents: 2000 }, { available: null }]) {
      assert.equal((await call('POST', '/admin/products', { ...body, ...bad }, at)).status, 400, JSON.stringify(bad));
    }

    const created = await call('POST', '/admin/products', body, at);
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const p = created.body;
    assert.equal(p.nameFr, 'Kiwis');
    assert.equal(p.merchant.id, m.id);
    const listed = async () => (await call('GET', '/products?category=e2e-produits')).body.some((x: any) => x.id === p.id);
    assert.equal(await listed(), true);
    assert.ok((await call('GET', '/merchant/products', undefined, mt)).body.some((x: any) => x.id === p.id));

    // Modification : null efface, le reste ne bouge pas ; le prix demande un motif, sinon rien n'est enregistré.
    const patch = (b: unknown, token = at) => call('PATCH', `/admin/products/${p.id}`, b, token);
    assert.equal((await patch({ nameFr: 'x' }, mt)).status, 403);
    assert.equal((await patch({ nameFr: null })).status, 400);
    const edited = (await patch({ nameFr: 'Kiwis verts', descriptionFr: null, imageUrl: 'https://images.unsplash.com/photo-1?w=640&h=480' })).body;
    assert.deepEqual([edited.nameFr, edited.nameAr, edited.descriptionFr, edited.priceCents], ['Kiwis verts', 'كيوي', null, '2000']);
    assert.equal((await patch({ nameFr: 'Autre', priceCents: 2500 })).body.code, 'REASON_REQUIRED');
    assert.equal((await call('GET', `/products/${p.id}`)).body.nameFr, 'Kiwis verts');
    assert.equal((await patch({ priceCents: 2500, note: 'Hausse du marché' })).body.priceCents, '2500');
    const h = (await call('GET', `/merchant/products/${p.id}/prices`, undefined, mt)).body;
    assert.deepEqual(h.map((x: any) => [x.newPriceCents, x.actorRole, x.note]), [['2500', 'ADMIN', 'Hausse du marché'], ['2000', 'ADMIN', null]]);

    // Hors vente : absent des rayons, fiche marquée indisponible, commande refusée ; puis retour en vente.
    assert.equal((await patch({ available: false })).body.available, false);
    assert.equal(await listed(), false);
    assert.equal((await call('GET', `/products/${p.id}`)).body.available, false);
    const order = { zone: 'RABAT', addressLine: '12 rue des Oudayas, Rabat', customerName: 'Client', items: [{ productId: p.id, quantity: 5 }] };
    assert.equal((await call('POST', '/orders', order, cust)).body.code, 'PRODUCT_UNAVAILABLE');
    const search = async (qs: string) => (await call('GET', `/admin/products?merchant=${m.id}&${qs}`, undefined, at)).body.total;
    assert.deepEqual([await search('available=false'), await search('available=true'), await search('category=e2e-produits'), await search('category=fruits')], [1, 0, 1, 0]);
    await patch({ available: true });
    assert.equal(await listed(), true);
    assert.equal((await call('PATCH', `/admin/products/${m.id}`, { available: true }, at)).status, 404);
  });

  test('gestion des comptes : recherche, rôles, suspension', async () => {
    const prisma = app.get(PrismaService);
    const [adminPhone, hubPhone, ownerPhone, courierPhone] = [rnd(), rnd(), rnd(), rnd()];
    const admin = await prisma.user.create({ data: { phone: adminPhone, fullName: 'Admin comptes', roles: ['ADMIN'], totpEnabledAt: new Date() } });
    const adminToken = await app.get(AuthService).sign(admin, true);
    const hubToken = await login(hubPhone);
    const hub = await prisma.user.update({ where: { phone: hubPhone }, data: { fullName: `Salma ${hubPhone}` } });

    // Réservé à l'administrateur validé par TOTP.
    assert.equal((await call('GET', '/admin/users', undefined, hubToken)).status, 403);
    assert.equal((await call('GET', '/admin/users', undefined, await app.get(AuthService).sign(admin))).body.code, 'MFA_REQUIRED');

    // Recherche par numéro au format local, par nom, et filtres.
    const find = async (qs: string) => (await call('GET', `/admin/users?${qs}`, undefined, adminToken)).body.items.map((u: any) => u.id);
    const local = `0${hubPhone.slice(4, 7)} ${hubPhone.slice(7)}`;
    assert.deepEqual(await find(`q=${encodeURIComponent(local)}`), [hub.id]);
    assert.deepEqual(await find(`q=${encodeURIComponent(`salma ${hubPhone}`)}`), [hub.id]);
    assert.deepEqual(await find(`q=${encodeURIComponent(local)}&role=HUB`), []);
    assert.equal((await call('GET', '/admin/users?role=ROI', undefined, adminToken)).status, 400);

    // Rôle donné puis retiré : effet immédiat avec le même jeton.
    const role = (id: string, r: string, granted: boolean) => call('POST', `/admin/users/${id}/roles`, { role: r, granted }, adminToken);
    assert.equal((await call('GET', '/hub/orders', undefined, hubToken)).status, 403);
    assert.deepEqual((await role(hub.id, 'HUB', true)).body.roles, ['CUSTOMER', 'HUB']);
    assert.equal((await call('GET', '/hub/orders', undefined, hubToken)).status, 200);
    assert.equal((await role(hub.id, 'HUB', false)).status, 200);
    assert.equal((await call('GET', '/hub/orders', undefined, hubToken)).status, 403);
    // Commerçant et livreur : seulement par un dossier approuvé.
    assert.equal((await role(hub.id, 'MERCHANT', true)).body.code, 'APPLICATION_REQUIRED');
    assert.equal((await role(hub.id, 'CUSTOMER', false)).status, 400);
    // Un administrateur ne peut pas se couper l'accès.
    assert.equal((await role(admin.id, 'ADMIN', false)).body.code, 'SELF');
    assert.equal((await call('POST', `/admin/users/${admin.id}/suspend`, { reason: 'x' }, adminToken)).body.code, 'SELF');

    // Suspension du commerçant : motif obligatoire, accès coupé, boutique masquée, puis tout revient.
    const owner = await prisma.user.create({ data: { phone: ownerPhone, roles: ['CUSTOMER', 'MERCHANT'] } });
    const shop = await prisma.merchant.create({ data: { legalName: 'S', displayNameFr: `Boutique ${ownerPhone}`, zone: 'RABAT', active: true, members: { create: { userId: owner.id } } } });
    const product = await prisma.product.create({ data: { merchantId: shop.id, nameFr: 'Miel', priceCents: 10000n } });
    const ownerToken = await login(ownerPhone);
    assert.deepEqual(await find(`q=${encodeURIComponent(`boutique ${ownerPhone}`)}`), [owner.id]);
    assert.equal((await call('POST', `/admin/users/${owner.id}/suspend`, { reason: '  ' }, adminToken)).status, 400);
    assert.ok((await call('POST', `/admin/users/${owner.id}/suspend`, { reason: 'Impayés' }, adminToken)).body.suspendedAt);
    assert.equal((await call('GET', '/auth/me', undefined, ownerToken)).body.code, 'ACCOUNT_SUSPENDED');
    assert.equal((await call('GET', `/products/${product.id}`)).status, 404);
    const order = { zone: 'RABAT', addressLine: '12 rue des Oudayas, Rabat', customerName: 'Client', deliverySlot: '18:00-21:00', items: [{ productId: product.id, quantity: 1 }] };
    assert.equal((await call('POST', '/orders', order, hubToken)).body.code, 'PRODUCT_UNAVAILABLE');
    assert.ok((await find('status=suspended')).includes(owner.id));
    await prisma.otpChallenge.deleteMany({ where: { phone: ownerPhone } });
    await call('POST', '/auth/otp/request', { phone: ownerPhone });
    assert.equal((await call('POST', '/auth/otp/verify', { phone: ownerPhone, code: sms.last.get(ownerPhone) })).body.code, 'ACCOUNT_SUSPENDED');
    const back = await call('POST', `/admin/users/${owner.id}/reactivate`, undefined, adminToken);
    assert.deepEqual(back.body.events.map((e: any) => [e.action, e.note, e.actor.phone]), [['REACTIVATED', null, adminPhone], ['SUSPENDED', 'Impayés', adminPhone]]);
    assert.equal((await call('GET', '/auth/me', undefined, ownerToken)).status, 200);
    assert.equal((await call('GET', `/products/${product.id}`)).status, 200);

    // Livreur suspendu : n'est plus proposé au local.
    const cu = await prisma.user.create({ data: { phone: courierPhone, roles: ['COURIER'] } });
    const courier = await prisma.courier.create({ data: { userId: cu.id, fleet: 'KHEDDAR', zone: 'RABAT', active: true } });
    const offered = async () => (await call('GET', '/hub/couriers', undefined, adminToken)).body.some((c: any) => c.id === courier.id);
    assert.equal(await offered(), true);
    await call('POST', `/admin/users/${cu.id}/suspend`, { reason: 'Absence' }, adminToken);
    assert.equal(await offered(), false);
  });

  test('deux administrateurs ne peuvent pas se retirer l’accès mutuellement', async () => {
    const prisma = app.get(PrismaService);
    const [a, b] = await Promise.all([rnd(), rnd()].map((phone) => prisma.user.create({ data: { phone, roles: ['ADMIN'], totpEnabledAt: new Date() } })));
    const [ta, tb] = await Promise.all([a, b].map((u) => app.get(AuthService).sign(u, true)));
    const revoke = { role: 'ADMIN', granted: false };
    const results = await Promise.all([call('POST', `/admin/users/${b.id}/roles`, revoke, ta), call('POST', `/admin/users/${a.id}/roles`, revoke, tb)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 403]);
  });

  test('compte entreprise : inscription, vérification, correction, modification', async () => {
    const prisma = app.get(PrismaService);
    const [phone, otherPhone, adminPhone] = [rnd(), rnd(), rnd()];
    const [buyer, other] = [await login(phone), await login(otherPhone)];
    const admin = await prisma.user.create({ data: { phone: adminPhone, roles: ['ADMIN'], totpEnabledAt: new Date() } });
    const adminToken = await app.get(AuthService).sign(admin, true);
    // ICE aléatoire dont la clé est juste, pour pouvoir relancer le test sur la même base.
    const root = String(randomInt(1e8, 1e9)) + '0000';
    const ice = root + String((97 - Number((BigInt(root) * 100n) % 97n)) % 97).padStart(2, '0');
    const form = { legalName: ' Café Atlas SARL ', ice: `${ice.slice(0, 9)} ${ice.slice(9, 13)}-${ice.slice(13)}`, headOffice: '12 avenue Mohammed V', city: 'Rabat', contactName: 'Nadia', tradeRegister: '', taxId: ' 4512 ', email: '' };
    const put = (body: object, t = buyer) => call('PUT', '/companies/mine', body, t);

    assert.equal((await call('GET', '/companies/mine')).status, 401);
    assert.deepEqual((await call('GET', '/companies/mine', undefined, buyer)).body, { company: null });
    for (const bad of [{ ice: '123' }, { ice: undefined }, { legalName: '  ' }, { headOffice: '' }, { email: 'x' }, { status: 'VERIFIED' }]) {
      assert.equal((await put({ ...form, ...bad })).status, 400, JSON.stringify(bad));
    }
    const created = await put(form);
    assert.equal(created.status, 200, JSON.stringify(created.body));
    const c = created.body.company;
    assert.deepEqual([c.legalName, c.ice, c.tradeRegister, c.taxId, c.email, c.status], ['Café Atlas SARL', ice, null, '4512', null, 'PENDING']);
    // Chacun ne voit que la sienne ; le back-office est réservé à l'administrateur validé par TOTP.
    assert.equal((await call('GET', '/companies/mine', undefined, other)).body.company, null);
    assert.equal((await call('GET', '/admin/companies', undefined, buyer)).status, 403);
    assert.equal((await call('GET', '/admin/companies', undefined, await app.get(AuthService).sign(admin))).body.code, 'MFA_REQUIRED');

    const list = async (qs: string) => (await call('GET', `/admin/companies?${qs}`, undefined, adminToken)).body;
    const found = await list(`status=PENDING&q=${encodeURIComponent(form.ice)}`);
    assert.deepEqual(found.items.map((x: any) => [x.id, x.iceKeyOk, x.sameIceCount, x.user.phone]), [[c.id, true, 0, phone]]);
    assert.ok(found.counts.PENDING >= 1);
    assert.equal((await list(`q=${encodeURIComponent(phone)}`)).total, 1);

    const review = (body: object, t = adminToken) => call('POST', `/admin/companies/${c.id}/review`, body, t);
    assert.equal((await review({ status: 'VERIFIED', updatedAt: c.updatedAt }, buyer)).status, 403);
    assert.equal((await review({ status: 'NEEDS_CORRECTION', updatedAt: c.updatedAt })).status, 400);
    const asked = await review({ status: 'NEEDS_CORRECTION', updatedAt: c.updatedAt, note: 'Siège incomplet' });
    assert.equal(asked.status, 200, JSON.stringify(asked.body));
    assert.equal((await call('GET', '/companies/mine', undefined, buyer)).body.company.reviewNote, 'Siège incomplet');
    // Le client corrige : l'ancienne fiche affichée au back-office ne peut plus être validée.
    const fixed = (await put({ ...form, headOffice: '12 avenue Mohammed V, Hassan' })).body.company;
    assert.deepEqual([fixed.id, fixed.status, fixed.reviewNote], [c.id, 'PENDING', null]);
    assert.equal((await review({ status: 'VERIFIED', updatedAt: asked.body.updatedAt })).body.code, 'STALE');
    assert.equal((await review({ status: 'VERIFIED', updatedAt: fixed.updatedAt })).body.status, 'VERIFIED');

    // Même ICE sur un autre compte : accepté, mais signalé.
    await put({ ...form, legalName: 'Autre' }, other);
    assert.deepEqual((await list(`q=${ice}`)).items.map((x: any) => x.sameIceCount), [1, 1]);

    const user = (await call('GET', `/admin/users/${(await prisma.user.findUniqueOrThrow({ where: { phone } })).id}`, undefined, adminToken)).body;
    assert.equal(user.company.ice, ice);
    assert.deepEqual(user.events.map((e: any) => e.action), ['COMPANY_VERIFIED', 'COMPANY_SUBMITTED', 'COMPANY_CORRECTION', 'COMPANY_SUBMITTED']);
  });
});
