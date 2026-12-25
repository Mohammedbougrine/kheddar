'use client';

import Link from 'next/link';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ZONE_LABELS } from '@kheddar/shared';
import { api } from '../../../lib/api';
import { mad, n, pick, type Category, type OrderView, type Product } from '../../../lib/shop';
import { getPriceDict } from '../../../lib/price-i18n';
import { getShop, ORDER_STATUS, type ShopDict } from '../../../lib/shop-i18n';
import { Shell } from '../../../components/shell';
import { Button, Card, ErrorText, Field } from '../../../components/ui';
import { OrderBadge } from '../../../components/store';
import { PriceManager } from '../../../components/price-manager';
import { IconBag, IconBox, IconDashboard, IconFolder, IconTag } from '../../../components/icons';

type Summary = { merchant: { id: string; displayNameFr: string; displayNameAr: string | null; zone: string }; byStatus: Record<string, number>; deliveredCount: number; deliveredSubtotalCents: string; ordersToday: number; products: number };

/** Action suivante proposée au commerçant selon le statut. */
const NEXT: Record<string, { to: string; key: keyof ShopDict; variant: 'accent' | 'primary' | 'danger' | 'secondary' }[]> = {
  PENDING: [{ to: 'ACCEPTED', key: 'accept', variant: 'accent' }, { to: 'REJECTED', key: 'reject', variant: 'danger' }],
  ACCEPTED: [{ to: 'PREPARING', key: 'startPrep', variant: 'primary' }],
  PREPARING: [{ to: 'READY_FOR_PICKUP', key: 'ready', variant: 'primary' }],
  READY_FOR_PICKUP: [{ to: 'IN_SHUTTLE', key: 'handShuttle', variant: 'accent' }],
};

function Orders({ locale, t, onChange }: { locale: string; t: ShopDict; onChange: () => void }) {
  const [orders, setOrders] = useState<OrderView[] | null>(null);
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api<OrderView[]>('/merchant/orders').then(setOrders).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); const i = setInterval(load, 15000); return () => clearInterval(i); }, [load]);
  const list = orders?.filter((o) => filter === 'all' || NEXT[o.status]) ?? [];
  async function move(id: string, to: string) {
    setError(null);
    try {
      const note = to === 'REJECTED' ? window.prompt(t.reject) ?? undefined : undefined;
      await api(`/merchant/orders/${id}/status`, { body: { to, note } });
      load(); onChange();
    } catch (e) { setError((e as Error).message); }
  }
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {(['open', 'all'] as const).map((f) => <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-3 py-1.5 text-sm ${filter === f ? 'bg-brand-900 text-white' : 'bg-white'}`}>{f === 'open' ? t.toProcess : t.orders}</button>)}
      </div>
      <ErrorText error={error} />
      {orders && !list.length && <Card>{t.nothing}</Card>}
      {list.map((o) => (
        <Card key={o.id} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><span className="font-bold" dir="ltr">{o.number}</span> <span className="text-sm text-slate-500">· {new Date(o.createdAt).toLocaleString(locale === 'ar' ? 'ar-MA' : 'fr-MA', { dateStyle: 'short', timeStyle: 'short' })}</span></div>
            <OrderBadge status={o.status} locale={locale} />
          </div>
          <ul className="text-sm">{o.items.map((i) => <li key={i.id}>{i.product.emoji} <b>{i.quantity}</b> × {i.nameSnapshot} <span className="text-slate-400">({i.product.unit})</span></li>)}</ul>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{o.customerName} · {ZONE_LABELS[o.zone][locale === 'ar' ? 'ar' : 'fr']} · <span dir="ltr">{o.deliverySlot}</span>{o.note && <> · « {o.note} »</>}</span>
            <span className="font-bold" dir="ltr">{mad(o.subtotalCents, locale)}</span>
          </div>
          {NEXT[o.status] && <div className="flex flex-wrap gap-2">{NEXT[o.status].map((a) => <Button key={a.to} variant={a.variant} onClick={() => move(o.id, a.to)}>{t[a.key] as string}</Button>)}</div>}
        </Card>
      ))}
    </div>
  );
}

const blank = { nameFr: '', nameAr: '', unit: 'kg', emoji: '', price: '', oldPrice: '', categoryId: '', descriptionFr: '', featured: false, available: true };

function Products({ locale, t }: { locale: string; t: ShopDict }) {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [edit, setEdit] = useState<(typeof blank & { id?: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api<Product[]>('/merchant/products').then(setProducts).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); api<Category[]>('/categories').then(setCats); }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    setError(null);
    const body = {
      nameFr: edit.nameFr, nameAr: edit.nameAr || undefined, unit: edit.unit, emoji: edit.emoji || undefined, descriptionFr: edit.descriptionFr || undefined,
      categoryId: edit.categoryId || undefined, priceCents: Math.round(Number(edit.price.replace(',', '.')) * 100),
      compareAtCents: edit.oldPrice ? Math.round(Number(edit.oldPrice.replace(',', '.')) * 100) : 0, featured: edit.featured, available: edit.available,
    };
    try {
      await api(edit.id ? `/merchant/products/${edit.id}` : '/merchant/products', { method: edit.id ? 'PATCH' : 'POST', body });
      setEdit(null); load();
    } catch (err) { setError((err as Error).message); }
  }
  async function toggle(p: Product) {
    try { await api(`/merchant/products/${p.id}`, { method: 'PATCH', body: { available: !p.available } }); load(); } catch (e) { setError((e as Error).message); }
  }

  return (
    <div className="space-y-4">
      {!edit && <Button variant="accent" onClick={() => setEdit({ ...blank })}>+ {t.newProduct}</Button>}
      {edit && (
        <Card>
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <Field label={t.nameFr} value={edit.nameFr} onChange={(e) => setEdit({ ...edit, nameFr: e.target.value })} required minLength={2} />
            <Field label={t.nameAr} value={edit.nameAr} onChange={(e) => setEdit({ ...edit, nameAr: e.target.value })} dir="rtl" />
            <Field label={t.price} value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} inputMode="decimal" required />
            <Field label={t.oldPrice} value={edit.oldPrice} onChange={(e) => setEdit({ ...edit, oldPrice: e.target.value })} inputMode="decimal" />
            <Field label={t.unit} value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value })} required />
            <Field label={t.emoji} value={edit.emoji} onChange={(e) => setEdit({ ...edit, emoji: e.target.value })} maxLength={8} placeholder="🍅" />
            <label className="block text-sm"><span className="mb-1 block text-slate-700">{t.category}</span>
              <select value={edit.categoryId} onChange={(e) => setEdit({ ...edit, categoryId: e.target.value })} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3">
                <option value="">—</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.emoji} {pick(locale, c.nameFr, c.nameAr)}</option>)}
              </select>
            </label>
            <Field label={t.description} value={edit.descriptionFr} onChange={(e) => setEdit({ ...edit, descriptionFr: e.target.value })} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.featured} onChange={(e) => setEdit({ ...edit, featured: e.target.checked })} />{t.featured}</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.available} onChange={(e) => setEdit({ ...edit, available: e.target.checked })} />{t.available}</label>
            <div className="flex gap-2 sm:col-span-2"><Button>{t.save}</Button><Button type="button" variant="secondary" onClick={() => setEdit(null)}>{t.cancel}</Button></div>
          </form>
        </Card>
      )}
      <ErrorText error={error} />
      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="w-full text-sm">
          <tbody className="divide-y divide-slate-100">
            {products?.map((p) => (
              <tr key={p.id} className={p.available ? '' : 'opacity-50'}>
                <td className="p-3 text-2xl">{p.emoji}</td>
                <td className="p-3"><div className="font-semibold">{pick(locale, p.nameFr, p.nameAr)}</div><div className="text-xs text-slate-500">{p.category ? pick(locale, p.category.nameFr, p.category.nameAr) : '—'} · {p.unit}</div></td>
                <td className="p-3 font-bold" dir="ltr">{mad(p.priceCents, locale)}{p.compareAtCents && <div className="text-xs font-normal text-slate-400 line-through">{mad(p.compareAtCents, locale)}</div>}</td>
                <td className="p-3"><label className="flex items-center gap-1"><input type="checkbox" checked={p.available} onChange={() => toggle(p)} />{t.available}</label></td>
                <td className="p-3 text-end"><button className="font-semibold text-brand-700 hover:underline" onClick={() => setEdit({ id: p.id, nameFr: p.nameFr, nameAr: p.nameAr ?? '', unit: p.unit, emoji: p.emoji ?? '', price: String(n(p.priceCents) / 100), oldPrice: p.compareAtCents ? String(n(p.compareAtCents) / 100) : '', categoryId: p.category?.id ?? '', descriptionFr: p.descriptionFr ?? '', featured: p.featured, available: p.available })}>{t.edit}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Dashboard({ locale, t, s }: { locale: string; t: ShopDict; s: Summary | null }) {
  if (!s) return null;
  const todo = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP'].reduce((a, k) => a + (s.byStatus[k] ?? 0), 0);
  const tiles = [[t.ordersToday, s.ordersToday], [t.toProcess, todo], [t.delivered, s.deliveredCount], [t.revenue, mad(s.deliveredSubtotalCents, locale)], [t.catalog, s.products]] as const;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {tiles.map(([label, v]) => <Card key={label}><div className="text-sm text-slate-500">{label}</div><div className="mt-1 text-2xl font-extrabold text-brand-950" dir="ltr">{v}</div></Card>)}
      </div>
      <Card>
        <h2 className="mb-3 font-bold text-brand-950">{t.orders}</h2>
        <div className="flex flex-wrap gap-2">{Object.entries(s.byStatus).map(([k, v]) => <span key={k} className={`rounded-full px-3 py-1 text-sm ${ORDER_STATUS[k]?.cls}`}>{ORDER_STATUS[k]?.[locale === 'ar' ? 'ar' : 'fr']} : <b>{v}</b></span>)}</div>
      </Card>
    </div>
  );
}

function MerchantSpace({ locale }: { locale: string }) {
  const t = getShop(locale);
  const tab = useSearchParams().get('tab') ?? 'dashboard';
  const [s, setS] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api<Summary>('/merchant/summary').then(setS).catch((e) => setError(e.status === 403 ? t.notMerchant : e.message)), [t]);
  useEffect(() => { load(); }, [load]);
  const nav = [
    { label: t.dashboard, icon: <IconDashboard />, href: `/${locale}/marchand`, active: tab === 'dashboard' },
    { label: t.orders, icon: <IconBag />, href: `/${locale}/marchand?tab=orders`, active: tab === 'orders' },
    { label: t.catalog, icon: <IconBox />, href: `/${locale}/marchand?tab=products`, active: tab === 'products' },
    { label: getPriceDict(locale).title, icon: <IconTag />, href: `/${locale}/marchand?tab=prices`, active: tab === 'prices' },
    { label: t.myFile, icon: <IconFolder />, href: `/${locale}/partner` },
  ];
  const title = tab === 'orders' ? t.orders : tab === 'products' ? t.catalog : tab === 'prices' ? getPriceDict(locale).title : t.merchantSpace;
  return (
    <Shell locale={locale} roles={['MERCHANT']} title={title} nav={nav}>
      {s?.merchant && <p className="mb-4 rounded-xl bg-brand-50 px-4 py-2 text-sm text-brand-950">🏪 {t.shopOf} : <b>{pick(locale, s.merchant.displayNameFr, s.merchant.displayNameAr)}</b></p>}
      {error ? <Card><p>{error}</p><Link href={`/${locale}/partner?kind=MERCHANT`} className="mt-3 inline-block font-semibold text-brand-700 underline">{t.myFile}</Link></Card>
        : tab === 'orders' ? <Orders locale={locale} t={t} onChange={load} /> : tab === 'products' ? <Products locale={locale} t={t} /> : tab === 'prices' ? <PriceManager locale={locale} /> : <Dashboard locale={locale} t={t} s={s} />}
    </Shell>
  );
}

export default function MerchantPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  return <Suspense><MerchantSpace locale={locale} /></Suspense>;
}
