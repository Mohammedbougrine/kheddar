'use client';

import Link from 'next/link';
import { use } from 'react';
import { FREE_DELIVERY_FROM_CENTS, MIN_ORDER_CENTS, placeLabel } from '@kheddar/shared';
import { DEFAULT_ZONE, cartSubtotal, fee, mad, openPlaceDialog, pick, setQty, useCart, usePlace } from '../../../lib/shop';
import { getShop } from '../../../lib/shop-i18n';
import { QtyStepper, StoreLayout } from '../../../components/store';
import { IconTrash } from '../../../components/icons';

export default function CartPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const t = getShop(locale);
  const cart = useCart();
  const [place] = usePlace();
  const zone = place?.zone ?? DEFAULT_ZONE;
  const sub = cartSubtotal(cart);
  const delivery = fee(zone, sub);
  const left = FREE_DELIVERY_FROM_CENTS - sub;
  return (
    <StoreLayout locale={locale}>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <h1 className="mb-4 text-2xl font-extrabold text-brand-950">{t.yourCart}</h1>
        {!cart.lines.length ? (
          <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
            <div className="text-6xl">🧺</div>
            <p className="mt-3 text-slate-600">{t.emptyCart}</p>
            <Link href={`/${locale}`} className="mt-5 inline-block rounded-xl bg-accent-500 px-6 py-3 font-semibold text-brand-950">{t.continueShopping}</Link>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="rounded-3xl bg-white p-4 shadow-sm sm:p-6">
              <p className="mb-3 text-sm text-slate-500">{t.soldBy} <span className="font-semibold text-brand-900">{cart.merchantName}</span></p>
              <ul className="divide-y divide-slate-100">
                {cart.lines.map((l) => (
                  <li key={l.productId} className="flex items-center gap-3 py-3" data-testid="cart-line">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-3xl">{l.emoji ?? '🛒'}</span>
                    <div className="min-w-0 flex-1">
                      <Link href={`/${locale}/produit/${l.productId}`} className="font-semibold text-brand-950 hover:underline">{pick(locale, l.name, l.nameAr)}</Link>
                      <div className="text-xs text-slate-500" dir="ltr">{mad(l.priceCents, locale)} / {l.unit}</div>
                    </div>
                    <QtyStepper qty={l.quantity} onChange={(q) => setQty(l.productId, q)} />
                    <div className="hidden w-24 text-end font-bold sm:block" dir="ltr">{mad(l.priceCents * l.quantity, locale)}</div>
                    <button onClick={() => setQty(l.productId, 0)} aria-label={t.remove} className="p-2 text-slate-400 hover:text-red-600"><IconTrash size={18} /></button>
                  </li>
                ))}
              </ul>
            </div>
            <aside className="h-fit space-y-4 rounded-3xl bg-white p-5 shadow-sm lg:sticky lg:top-40">
              <div className="flex items-center justify-between gap-3 text-sm">
                <div><div className="text-slate-600">{t.deliverTo}</div><div className="font-semibold text-brand-950">{placeLabel(place ?? { zone }, locale === 'ar' ? 'ar' : 'fr')}</div></div>
                <button type="button" onClick={openPlaceDialog} className="font-semibold text-brand-700 hover:underline">{t.change}</button>
              </div>
              <div className="rounded-xl bg-brand-50 p-3 text-sm">
                <div className="mb-2 h-2 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-brand-700" style={{ width: `${Math.min(100, (sub / FREE_DELIVERY_FROM_CENTS) * 100)}%` }} /></div>
                {left > 0 ? t.freeIn(mad(left, locale)) : t.freeReached}
              </div>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between"><dt>{t.subtotal}</dt><dd dir="ltr">{mad(sub, locale)}</dd></div>
                <div className="flex justify-between"><dt>{t.deliveryFee}</dt><dd dir="ltr">{delivery ? mad(delivery, locale) : t.free}</dd></div>
                <div className="flex justify-between border-t pt-2 text-lg font-extrabold text-brand-950"><dt>{t.total}</dt><dd dir="ltr">{mad(sub + delivery, locale)}</dd></div>
              </dl>
              {sub < MIN_ORDER_CENTS && <p className="text-sm text-red-700">{t.minOrder(mad(MIN_ORDER_CENTS, locale))}</p>}
              <Link aria-disabled={sub < MIN_ORDER_CENTS} href={sub < MIN_ORDER_CENTS ? '#' : `/${locale}/commande`} className={`block rounded-xl px-6 py-3 text-center font-semibold ${sub < MIN_ORDER_CENTS ? 'pointer-events-none bg-slate-200 text-slate-500' : 'bg-accent-500 text-brand-950 hover:bg-accent-400'}`}>{t.checkout}</Link>
              <p className="text-center text-xs text-slate-500">💵 {t.perkCod}</p>
            </aside>
          </div>
        )}
      </div>
    </StoreLayout>
  );
}
