'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DELIVERY_SLOTS, ZONES, ZONE_LABELS, type Zone } from '@kheddar/shared';
import { api, ApiError, session } from '../../../lib/api';
import { cartSubtotal, clearCart, fee, mad, pick, readCart, updateCartPrices, useCart, useZone, type OrderView } from '../../../lib/shop';
import { getShop } from '../../../lib/shop-i18n';
import { StoreLayout } from '../../../components/store';
import { Button, ErrorText, Field } from '../../../components/ui';

const NAME_KEY = 'kheddar.customer';

export default function CheckoutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const t = getShop(locale);
  const router = useRouter();
  const cart = useCart();
  const [zone, setZone] = useZone();
  const [phone, setPhone] = useState('');
  const [form, setForm] = useState({ customerName: '', addressLine: '', deliverySlot: DELIVERY_SLOTS[3] as string, note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const s = session();
    if (!s) { router.replace(`/${locale}/login?next=/${locale}/commande`); return; }
    if (!readCart().lines.length) { router.replace(`/${locale}/panier`); return; }
    setPhone(s.phone);
    try { setForm((f) => ({ ...f, ...JSON.parse(localStorage.getItem(NAME_KEY) ?? '{}') })); } catch { /* rien */ }
  }, [locale, router]);

  const sub = cartSubtotal(cart);
  const delivery = fee(zone, sub);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      localStorage.setItem(NAME_KEY, JSON.stringify({ customerName: form.customerName, addressLine: form.addressLine }));
      const o = await api<OrderView>('/orders', { body: { ...form, note: form.note || undefined, zone, items: cart.lines.map((l) => ({ productId: l.productId, quantity: l.quantity, unitPriceCents: l.priceCents })) } });
      clearCart();
      router.replace(`/${locale}/commandes/${o.id}?nouvelle=1`);
    } catch (err) {
      if (err instanceof ApiError && err.body?.code === 'PRICE_CHANGED') {
        const names = cart.lines.filter((l) => err.body.prices.some((p: { productId: string }) => p.productId === l.productId)).map((l) => pick(locale, l.name, l.nameAr));
        updateCartPrices(err.body.prices);
        setError(t.priceChanged(names.join(', ')));
      } else setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <StoreLayout locale={locale}>
      <form onSubmit={submit} className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <h1 className="text-2xl font-extrabold text-brand-950">{t.checkoutTitle}</h1>
          <section className="space-y-4 rounded-3xl bg-white p-5 shadow-sm">
            <h2 className="font-bold text-brand-950">{t.yourDetails}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.fullName} value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} required minLength={2} autoComplete="name" />
              <Field label={t.phone} value={phone} disabled dir="ltr" />
            </div>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-700">{t.zone}</span>
              <select value={zone} onChange={(e) => setZone(e.target.value as Zone)} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3">
                {ZONES.map((z) => <option key={z} value={z}>{ZONE_LABELS[z][locale === 'ar' ? 'ar' : 'fr']}</option>)}
              </select>
            </label>
            <Field label={t.address} value={form.addressLine} onChange={(e) => setForm({ ...form, addressLine: e.target.value })} required minLength={5} autoComplete="street-address" />
          </section>
          <section className="rounded-3xl bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-bold text-brand-950">{t.slot}</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DELIVERY_SLOTS.map((s) => (
                <label key={s} className={`cursor-pointer rounded-xl border p-3 text-center text-sm font-semibold ${form.deliverySlot === s ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-slate-200'}`} dir="ltr">
                  <input type="radio" name="slot" className="sr-only" checked={form.deliverySlot === s} onChange={() => setForm({ ...form, deliverySlot: s })} />{s}
                </label>
              ))}
            </div>
            <label className="mt-4 block text-sm">
              <span className="mb-1 block text-slate-700">{t.note}</span>
              <textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={500} rows={2} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
            </label>
          </section>
          <section className="rounded-3xl bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-bold text-brand-950">{t.payment}</h2>
            <div className="flex items-start gap-3 rounded-xl border-2 border-brand-700 bg-brand-50 p-4">
              <span className="text-2xl">💵</span>
              <div><div className="font-semibold text-brand-950">{t.codTitle}</div><p className="text-sm text-slate-600">{t.codDesc}</p></div>
            </div>
          </section>
        </div>
        <aside className="h-fit space-y-4 rounded-3xl bg-white p-5 shadow-sm lg:sticky lg:top-40">
          <h2 className="font-bold text-brand-950">{t.summary}</h2>
          <p className="text-sm text-slate-500">{t.soldBy} {cart.merchantName}</p>
          <ul className="space-y-1 text-sm">
            {cart.lines.map((l) => <li key={l.productId} className="flex justify-between gap-2"><span>{l.quantity} × {pick(locale, l.name, l.nameAr)}</span><span dir="ltr">{mad(l.priceCents * l.quantity, locale)}</span></li>)}
          </ul>
          <dl className="space-y-2 border-t pt-3 text-sm">
            <div className="flex justify-between"><dt>{t.subtotal}</dt><dd dir="ltr">{mad(sub, locale)}</dd></div>
            <div className="flex justify-between"><dt>{t.deliveryFee}</dt><dd dir="ltr">{delivery ? mad(delivery, locale) : t.free}</dd></div>
            <div className="flex justify-between border-t pt-2 text-lg font-extrabold text-brand-950"><dt>{t.total}</dt><dd dir="ltr">{mad(sub + delivery, locale)}</dd></div>
          </dl>
          <ErrorText error={error} />
          <Button variant="accent" disabled={busy || !cart.lines.length} className="w-full text-base">{t.confirmOrder}</Button>
        </aside>
      </form>
    </StoreLayout>
  );
}
