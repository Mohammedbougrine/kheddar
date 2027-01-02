'use client';

import { Suspense, use, useCallback, useEffect, useState } from 'react';
import { addressLabel, mapsUrl } from '@kheddar/shared';
import { api } from '../../../lib/api';
import { mad, n, type OrderView } from '../../../lib/shop';
import { getShop } from '../../../lib/shop-i18n';
import { Shell } from '../../../components/shell';
import { Button, Card, ErrorText } from '../../../components/ui';
import { OrderBadge } from '../../../components/store';
import { IconBike, IconPin } from '../../../components/icons';

function Deliveries({ locale }: { locale: string }) {
  const t = getShop(locale);
  const [list, setList] = useState<OrderView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api<OrderView[]>('/courier/deliveries').then(setList).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); const i = setInterval(load, 15000); return () => clearInterval(i); }, [load]);
  async function act(path: string, body: unknown) {
    setError(null);
    try { await api(path, { body }); load(); } catch (e) { setError((e as Error).message); }
  }
  const L = locale === 'ar' ? 'ar' : 'fr';
  return (
    <div className="space-y-4">
      <ErrorText error={error} />
      {list && !list.length && <Card>{t.noDeliveries}</Card>}
      {list?.map((o) => {
        return (
          <Card key={o.id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-bold" dir="ltr">{o.number}</span><OrderBadge status={o.status} locale={locale} /></div>
            <div><div className="text-lg font-semibold">{o.customerName}</div><div className="text-slate-600">{addressLabel(o.deliveryAddress, L)}</div>{o.deliveryAddress.location && <div className="flex items-center gap-1 text-sm font-semibold text-brand-700"><IconPin size={16} />{t.exactPosition} <span dir="ltr">(± {o.deliveryAddress.location.accuracy} m)</span></div>}<div className="text-sm text-slate-500" dir="ltr">{o.deliverySlot}</div>{o.note && <div className="mt-1 rounded bg-amber-50 p-2 text-sm">« {o.note} »</div>}</div>
            <div className="flex flex-wrap gap-2">
              <a href={`tel:${o.customerPhone}`} className="rounded-xl border border-brand-700/30 px-4 py-2 text-sm font-semibold text-brand-900">📞 {t.call}</a>
              <a href={mapsUrl(o.deliveryAddress)} target="_blank" rel="noreferrer" className="rounded-xl border border-brand-700/30 px-4 py-2 text-sm font-semibold text-brand-900">🗺️ {t.map}</a>
            </div>
            {o.status === 'OUT_FOR_DELIVERY' && (
              <>
                <div className="rounded-xl bg-accent-400/30 p-3 text-center"><div className="text-sm">{t.collect}</div><div className="text-3xl font-extrabold text-brand-950" dir="ltr">{mad(o.totalCents, locale)}</div></div>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="accent" onClick={() => { if (window.confirm(`${t.deliveredBtn} : ${mad(o.totalCents, locale)} ?`)) act(`/courier/deliveries/${o.id}/delivered`, { collectedCents: n(o.totalCents) }); }}>{t.deliveredBtn}</Button>
                  <Button variant="secondary" onClick={() => { const note = window.prompt(t.failedBtn); if (note !== null) act(`/courier/deliveries/${o.id}/failed`, { note: note || undefined }); }}>{t.failedBtn}</Button>
                </div>
              </>
            )}
          </Card>
        );
      })}
    </div>
  );
}

export default function CourierPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const t = getShop(locale);
  return (
    <Suspense>
      <Shell locale={locale} roles={['COURIER']} title={t.myDeliveries} nav={[{ label: t.myDeliveries, icon: <IconBike />, href: `/${locale}/livreur`, active: true }]}>
        <Deliveries locale={locale} />
      </Shell>
    </Suspense>
  );
}
