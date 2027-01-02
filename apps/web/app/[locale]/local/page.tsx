'use client';

import { Suspense, use, useCallback, useEffect, useState } from 'react';
import { ZONE_LABELS, mapsUrl, placeLabel } from '@kheddar/shared';
import { api } from '../../../lib/api';
import { mad, n, pick, type OrderView } from '../../../lib/shop';
import { getShop } from '../../../lib/shop-i18n';
import { Shell } from '../../../components/shell';
import { Button, Card, ErrorText } from '../../../components/ui';
import { OrderBadge } from '../../../components/store';
import { IconWarehouse } from '../../../components/icons';

type Courier = { id: string; zone: string; vehicle: string | null; user: { fullName: string | null; phone: string }; _count: { deliveries: number } };

function Hub({ locale }: { locale: string }) {
  const t = getShop(locale);
  const [orders, setOrders] = useState<OrderView[] | null>(null);
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [pick_, setPick] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    api<OrderView[]>('/hub/orders').then(setOrders).catch((e) => setError(e.message));
    api<Courier[]>('/hub/couriers').then(setCouriers).catch(() => {});
  }, []);
  useEffect(() => { load(); const i = setInterval(load, 15000); return () => clearInterval(i); }, [load]);
  async function act(path: string, body?: unknown) {
    setError(null);
    try { await api(path, { method: 'POST', body }); load(); } catch (e) { setError((e as Error).message); }
  }
  const by = (s: string) => orders?.filter((o) => o.status === s) ?? [];
  const cash = orders?.filter((o) => o.paymentStatus === 'COLLECTED') ?? [];
  const atMerchant = orders?.filter((o) => ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP'].includes(o.status)) ?? [];
  const done = orders?.filter((o) => ['DELIVERED', 'UNDELIVERED', 'REJECTED', 'CANCELLED'].includes(o.status) && o.paymentStatus !== 'COLLECTED').reverse() ?? [];
  const L = locale === 'ar' ? 'ar' : 'fr';

  const row = (o: OrderView, actions?: React.ReactNode) => (
    <Card key={o.id} className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-bold" dir="ltr">{o.number}</span><OrderBadge status={o.status} locale={locale} /></div>
      <div className="text-sm text-slate-600">{pick(locale, o.merchant.displayNameFr, o.merchant.displayNameAr)} → {o.customerName}, {o.deliveryAddress.line} ({placeLabel(o.deliveryAddress, L)}) · <span dir="ltr">{o.deliverySlot}</span>{o.deliveryAddress.location && <> · <a href={mapsUrl(o.deliveryAddress)} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline">{t.exactPosition}</a></>}</div>
      <div className="text-sm">{o.items.reduce((a, i) => a + i.quantity, 0)} {t.items} · <b dir="ltr">{mad(o.totalCents, locale)}</b> {o.courier && <>· 🛵 {o.courier.user.fullName}</>}</div>
      {actions}
    </Card>
  );

  return (
    <div className="space-y-8">
      <ErrorText error={error} />
      <section>
        <h2 className="mb-3 text-lg font-bold text-brand-950">{t.atMerchant} ({atMerchant.length})</h2>
        <div className="grid gap-3 lg:grid-cols-2">{atMerchant.map((o) => row(o))}</div>
        {!atMerchant.length && <p className="text-sm text-slate-500">{t.nothing}</p>}
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold text-brand-950">{t.toReceive} ({by('IN_SHUTTLE').length})</h2>
        <div className="grid gap-3 lg:grid-cols-2">{by('IN_SHUTTLE').map((o) => row(o, <Button variant="accent" onClick={() => act(`/hub/orders/${o.id}/receive`)}>{t.receive}</Button>))}</div>
        {!by('IN_SHUTTLE').length && <p className="text-sm text-slate-500">{t.nothing}</p>}
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold text-brand-950">{t.atHub} ({by('AT_HUB').length})</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {by('AT_HUB').map((o) => row(o, (
            <div className="flex flex-wrap gap-2">
              <select aria-label={t.chooseCourier} value={pick_[o.id] ?? ''} onChange={(e) => setPick({ ...pick_, [o.id]: e.target.value })} className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm">
                <option value="">{t.chooseCourier}</option>
                {couriers.map((c) => <option key={c.id} value={c.id}>{c.user.fullName ?? c.user.phone} · {ZONE_LABELS[c.zone as keyof typeof ZONE_LABELS]?.[L]} ({c._count.deliveries})</option>)}
              </select>
              <Button disabled={!pick_[o.id]} onClick={() => act(`/hub/orders/${o.id}/assign`, { courierId: pick_[o.id] })}>{t.assign}</Button>
            </div>
          )))}
        </div>
        {!by('AT_HUB').length && <p className="text-sm text-slate-500">{t.nothing}</p>}
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold text-brand-950">{t.outForDelivery} ({by('OUT_FOR_DELIVERY').length})</h2>
        <div className="grid gap-3 lg:grid-cols-2">{by('OUT_FOR_DELIVERY').map((o) => row(o))}</div>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold text-brand-950">{t.cash} — <span dir="ltr">{mad(cash.reduce((a, o) => a + n(o.collectedCents), 0), locale)}</span></h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {cash.map((o) => row(o, (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>💵 <b dir="ltr">{mad(o.collectedCents, locale)}</b>{n(o.collectedCents) !== n(o.totalCents) && <span className="ms-2 rounded bg-red-100 px-2 text-red-700">≠ {mad(o.totalCents, locale)}</span>}</span>
              <Button variant="accent" onClick={() => act(`/hub/orders/${o.id}/reconcile`)}>{t.reconcile}</Button>
            </div>
          )))}
        </div>
        {!cash.length && <p className="text-sm text-slate-500">{t.nothing}</p>}
      </section>
      {done.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold text-brand-950">{t.recentDone} ({done.length})</h2>
          <div className="grid gap-3 lg:grid-cols-2">{done.map((o) => row(o))}</div>
        </section>
      )}
    </div>
  );
}

export default function HubPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const t = getShop(locale);
  return (
    <Suspense>
      <Shell locale={locale} roles={['HUB', 'ADMIN']} title={t.hubSpace} nav={[{ label: t.hubSpace, icon: <IconWarehouse />, href: `/${locale}/local`, active: true }]}>
        <Hub locale={locale} />
      </Shell>
    </Suspense>
  );
}
