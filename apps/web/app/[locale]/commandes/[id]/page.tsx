'use client';

import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { addressLabel } from '@kheddar/shared';
import { api } from '../../../../lib/api';
import { mad, pick, type OrderView } from '../../../../lib/shop';
import { getShop, PAYMENT_STATUS } from '../../../../lib/shop-i18n';
import { OrderBadge, OrderTimeline, StoreLayout } from '../../../../components/store';
import { Button, ErrorText } from '../../../../components/ui';

function Detail({ locale, id }: { locale: string; id: string }) {
  const t = getShop(locale);
  const fresh = useSearchParams().get('nouvelle');
  const [o, setO] = useState<OrderView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const load = useCallback(() => api<OrderView>(`/orders/${id}`)
    .then((x) => { setO(x); setError(null); setSignedOut(false); })
    .catch((e) => { setError(e.message); if (e.status === 401) setSignedOut(true); }), [id]);
  const done = !!o && ['DELIVERED', 'UNDELIVERED', 'REJECTED', 'CANCELLED'].includes(o.status);
  // Actualisation toutes les 20 s tant que la commande est en cours (et que l'on est connecté).
  useEffect(() => { load(); if (done || signedOut) return; const i = setInterval(load, 20000); return () => clearInterval(i); }, [load, done, signedOut]);
  const relogin = signedOut && <Link href={`/${locale}/login?next=/${locale}/commandes/${id}`} className="mt-2 inline-block font-semibold text-brand-700 underline">{locale === 'ar' ? 'تسجيل الدخول' : 'Se reconnecter'}</Link>;
  if (!o) return <div className="mx-auto max-w-5xl p-6"><ErrorText error={error} />{relogin}</div>;
  const L = locale === 'ar' ? 'ar' : 'fr';
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      {fresh && <p className="mb-4 rounded-2xl bg-brand-700 p-4 font-semibold text-white">✓ {t.orderPlaced}</p>}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-950">{t.orderNo} <span dir="ltr">{o.number}</span></h1>
          <p className="text-sm text-slate-500">{t.placedOn} {new Date(o.createdAt).toLocaleString(locale === 'ar' ? 'ar-MA' : 'fr-MA', { dateStyle: 'long', timeStyle: 'short' })}</p>
        </div>
        <OrderBadge status={o.status} locale={locale} />
      </div>
      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="rounded-3xl bg-white p-5 shadow-sm">
            <h2 className="mb-4 font-bold text-brand-950">{t.tracking}</h2>
            <OrderTimeline order={o} locale={locale} />
            {o.courier && o.status === 'OUT_FOR_DELIVERY' && <p className="mt-4 rounded-xl bg-accent-400/30 p-3 text-sm">🛵 {t.courier} : {o.courier.user.fullName} · <a className="font-semibold underline" href={`tel:${o.courier.user.phone}`} dir="ltr">{o.courier.user.phone}</a></p>}
          </section>
          <section className="rounded-3xl bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-bold text-brand-950">{t.details}</h2>
            <ul className="divide-y divide-slate-100 text-sm">
              {o.items.map((i) => <li key={i.id} className="flex justify-between gap-3 py-2"><span>{i.product.emoji} {i.quantity} × {i.nameSnapshot} <span className="text-slate-400">({i.product.unit})</span></span><span dir="ltr">{mad(Number(i.unitPriceCents) * i.quantity, locale)}</span></li>)}
            </ul>
          </section>
        </div>
        <aside className="h-fit space-y-4 rounded-3xl bg-white p-5 text-sm shadow-sm">
          <div><div className="text-slate-500">{t.soldBy}</div><div className="font-semibold">{pick(locale, o.merchant.displayNameFr, o.merchant.displayNameAr)}</div></div>
          <div><div className="text-slate-500">{t.address}</div><div className="font-semibold">{addressLabel(o.deliveryAddress, L)}</div>{o.deliveryAddress.location && <div className="mt-1 text-brand-700">{t.positionSaved}</div>}</div>
          {o.deliverySlot && <div><div className="text-slate-500">{t.slot}</div><div className="font-semibold" dir="ltr">{o.deliverySlot}</div></div>}
          <dl className="space-y-1 border-t pt-3">
            <div className="flex justify-between"><dt>{t.subtotal}</dt><dd dir="ltr">{mad(o.subtotalCents, locale)}</dd></div>
            <div className="flex justify-between"><dt>{t.deliveryFee}</dt><dd dir="ltr">{Number(o.deliveryFeeCents) ? mad(o.deliveryFeeCents, locale) : t.free}</dd></div>
            <div className="flex justify-between text-lg font-extrabold text-brand-950"><dt>{t.total}</dt><dd dir="ltr">{mad(o.totalCents, locale)}</dd></div>
          </dl>
          <p className="rounded-xl bg-brand-50 p-3">💵 {PAYMENT_STATUS[o.paymentStatus]?.[L]}</p>
          {o.status === 'PENDING' && <Button variant="secondary" className="w-full" onClick={async () => { if (window.confirm(t.cancelConfirm)) { try { setO(await api<OrderView>(`/orders/${o.id}/cancel`, { method: 'POST' })); } catch (e) { setError((e as Error).message); } } }}>{t.cancelOrder}</Button>}
          <ErrorText error={error} />{relogin}
        </aside>
      </div>
    </div>
  );
}

export default function OrderPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = use(params);
  return <StoreLayout locale={locale}><Suspense><Detail locale={locale} id={id} /></Suspense></StoreLayout>;
}
