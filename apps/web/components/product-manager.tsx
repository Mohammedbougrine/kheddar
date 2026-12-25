'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { MAX_PRICE_CENTS, MIN_PRICE_CENTS } from '@kheddar/shared';
import { api } from '../lib/api';
import { getProductsDict, type ProductsDict } from '../lib/products-i18n';
import { cents, mad, pick, priceText, type Category, type MerchantRef, type Product } from '../lib/shop';
import { IconBox } from './icons';
import { Button, Card, ErrorText, Field } from './ui';

const SELECT = 'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm';
type Page = { items: Product[]; total: number; pageSize: number };

function Thumb({ url, off = false }: { url: string | null; off?: boolean }) {
  const [broken, setBroken] = useState<string | null>(null);
  const cls = `h-14 w-14 shrink-0 rounded-xl ${off ? 'opacity-50 grayscale' : ''}`;
  if (url && broken !== url) return <img src={url} alt="" loading="lazy" onError={() => setBroken(url)} className={`${cls} bg-slate-100 object-cover`} />;
  return <span className={`${cls} flex items-center justify-center bg-brand-50 text-brand-700`}><IconBox /></span>;
}

const formOf = (p: Product | null, merchantId: string) => ({
  merchantId: p?.merchant.id ?? merchantId, nameFr: p?.nameFr ?? '', nameAr: p?.nameAr ?? '', categoryId: p?.category?.id ?? '', unit: p?.unit ?? 'kg',
  price: priceText(p?.priceCents ?? null), old: priceText(p?.compareAtCents ?? null), imageUrl: p?.imageUrl ?? '',
  descriptionFr: p?.descriptionFr ?? '', descriptionAr: p?.descriptionAr ?? '', featured: p?.featured ?? false, available: p?.available ?? true,
});
type Form = ReturnType<typeof formOf>;

/** Ajout (product null) ou modification. Seuls les champs modifiés sont envoyés, pour ne pas écraser ce que le commerçant change en même temps. */
function ProductForm({ product, defaultMerchant, merchants, categories, locale, t, onDone, onCancel }: {
  product: Product | null; defaultMerchant: string; merchants: MerchantRef[]; categories: Category[]; locale: string; t: ProductsDict; onDone: (p: Product) => void; onCancel: () => void;
}) {
  const [initial] = useState(() => formOf(product, defaultMerchant));
  const [f, setF] = useState<Form>(initial);
  const [note, setNote] = useState('');
  const [brokenPhoto, setBrokenPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.scrollIntoView({ block: 'start' }); }, []);
  const bind = (k: 'nameFr' | 'nameAr' | 'unit' | 'price' | 'old' | 'imageUrl' | 'descriptionFr' | 'descriptionAr') => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  const priceEdited = !product || f.price !== initial.price || f.old !== initial.old;
  const photo = f.imageUrl.trim();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const priceCents = cents(f.price);
    const compareAtCents = f.old.trim() ? cents(f.old) : 0;
    if (priceEdited) {
      if (!(priceCents >= MIN_PRICE_CENTS && priceCents <= MAX_PRICE_CENTS)) return setError(t.badPrice);
      if (f.old.trim() && !(compareAtCents > priceCents && compareAtCents <= MAX_PRICE_CENTS)) return setError(t.badOld);
      if (product && note.trim().length < 3) return setError(t.reasonMissing);
    }
    const body: Record<string, unknown> = priceEdited ? { priceCents, compareAtCents } : {};
    if (product && priceEdited) body.note = note.trim();
    if (!product) body.merchantId = f.merchantId;
    for (const k of ['nameFr', 'unit', 'featured', 'available'] as const) if (!product || f[k] !== initial[k]) body[k] = f[k];
    for (const k of ['nameAr', 'categoryId', 'imageUrl', 'descriptionFr', 'descriptionAr'] as const) if (!product || f[k] !== initial[k]) body[k] = f[k].trim() || null;
    setBusy(true);
    try {
      onDone(await api<Product>(product ? `/admin/products/${product.id}` : '/admin/products', { method: product ? 'PATCH' : 'POST', body }));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div ref={top} className="scroll-mt-4">
      <Card>
        <h2 className="mb-4 text-lg font-bold text-brand-950">{product ? `${t.editTitle} : ${pick(locale, product.nameFr, product.nameAr)}` : t.add}</h2>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2" data-testid="product-form">
          <label className="block text-sm"><span className="mb-1 block text-slate-700">{t.merchant}</span>
            <select required disabled={!!product} value={f.merchantId} onChange={(e) => setF({ ...f, merchantId: e.target.value })} className={`${SELECT} disabled:bg-slate-100`}>
              <option value="">{t.chooseMerchant}</option>{merchants.map((m) => <option key={m.id} value={m.id}>{pick(locale, m.displayNameFr, m.displayNameAr)}</option>)}
            </select>
          </label>
          <label className="block text-sm"><span className="mb-1 block text-slate-700">{t.category}</span>
            <select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })} className={SELECT}>
              <option value="">{t.noCategory}</option>{categories.map((c) => <option key={c.id} value={c.id}>{pick(locale, c.nameFr, c.nameAr)}</option>)}
            </select>
          </label>
          <Field label={t.nameFr} {...bind('nameFr')} required minLength={2} maxLength={120} dir="ltr" />
          <Field label={t.nameAr} {...bind('nameAr')} maxLength={120} dir="rtl" />
          <Field label={t.price} {...bind('price')} required inputMode="decimal" dir="ltr" />
          <Field label={t.oldPrice} {...bind('old')} inputMode="decimal" dir="ltr" />
          {product && priceEdited && <div className="sm:col-span-2"><Field label={t.reason} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} /></div>}
          <Field label={t.unit} {...bind('unit')} required maxLength={40} />
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1"><Field label={t.photo} {...bind('imageUrl')} type="url" pattern="https://.*" maxLength={500} dir="ltr" /></div>
            {photo.startsWith('https://') && <img key={photo} src={photo} alt="" onError={() => setBrokenPhoto(photo)} className={`h-11 w-11 shrink-0 rounded-xl bg-slate-100 object-cover ${brokenPhoto === photo ? 'hidden' : ''}`} />}
          </div>
          {photo && brokenPhoto === photo && <p className="text-sm text-red-700 sm:col-span-2">{t.photoBroken}</p>}
          <Field label={t.descriptionFr} {...bind('descriptionFr')} maxLength={1000} dir="ltr" />
          <Field label={t.descriptionAr} {...bind('descriptionAr')} maxLength={1000} dir="rtl" />
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={f.available} onChange={(e) => setF({ ...f, available: e.target.checked })} />{t.onSale}</label>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={f.featured} onChange={(e) => setF({ ...f, featured: e.target.checked })} />{t.featured}</label>
          <div className="space-y-3 sm:col-span-2">
            <ErrorText error={error} />
            <div className="flex gap-2"><Button disabled={busy}>{t.save}</Button><Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>{t.cancel}</Button></div>
          </div>
        </form>
      </Card>
    </div>
  );
}

/** Back-office : ajouter, modifier ou rendre indisponible un produit de n'importe quel commerçant. */
export function ProductManager({ locale }: { locale: string }) {
  const t = getProductsDict(locale);
  const [merchants, setMerchants] = useState<MerchantRef[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState('');
  const [available, setAvailable] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page | null>(null);
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    api<MerchantRef[]>('/admin/merchants').then(setMerchants).catch((e) => setError(e.message));
    api<Category[]>('/categories').then(setCategories).catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (q.trim() === query) return;
    const i = setTimeout(() => { setQuery(q.trim()); setPage(1); }, 300);
    return () => clearTimeout(i);
  }, [q, query]);

  const load = useCallback(async () => {
    const run = ++latest.current;
    try {
      const r = await api<Page>(`/admin/products?${new URLSearchParams({ q: query, merchant, category, available, page: String(page) })}`);
      if (run === latest.current) setData(r); // sinon, une recherche plus récente est partie entre-temps
    } catch (e) {
      if (run === latest.current) setError((e as Error).message);
    }
  }, [query, merchant, category, available, page]);
  useEffect(() => { load(); }, [load]);

  function filter(set: (v: string) => void) { return (e: { target: { value: string } }) => { set(e.target.value); setPage(1); }; }
  const nameOf = (p: Product) => pick(locale, p.nameFr, p.nameAr);
  function open(p: Product | 'new') { setError(null); setDone(null); setEditing(p); }

  async function toggle(p: Product) {
    setBusy(p.id); setError(null); setDone(null);
    try {
      const updated = await api<Product>(`/admin/products/${p.id}`, { method: 'PATCH', body: { available: !p.available } });
      // La ligne reste en place, même si un filtre d'état est actif : on peut annuler tout de suite.
      setData((d) => d && { ...d, items: d.items.map((x) => (x.id === p.id ? updated : x)) });
      setDone(updated.available ? t.shown(nameOf(updated)) : t.hidden(nameOf(updated)));
    } catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">{t.intro}</p>
      {editing ? (
        <ProductForm key={editing === 'new' ? 'new' : editing.id} product={editing === 'new' ? null : editing} defaultMerchant={merchant} merchants={merchants} categories={categories} locale={locale} t={t}
          onCancel={() => setEditing(null)}
          onDone={(p) => { setDone(editing === 'new' ? t.created(nameOf(p)) : t.saved(nameOf(p))); setEditing(null); load(); }} />
      ) : <Button variant="accent" onClick={() => open('new')}>+ {t.add}</Button>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Field label={t.search} type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="block text-sm"><span className="mb-1 block text-slate-700">{t.merchant}</span>
          <select value={merchant} onChange={filter(setMerchant)} className={SELECT}><option value="">{t.allMerchants}</option>{merchants.map((m) => <option key={m.id} value={m.id}>{pick(locale, m.displayNameFr, m.displayNameAr)}</option>)}</select>
        </label>
        <label className="block text-sm"><span className="mb-1 block text-slate-700">{t.category}</span>
          <select value={category} onChange={filter(setCategory)} className={SELECT}><option value="">{t.allCategories}</option>{categories.map((c) => <option key={c.id} value={c.slug}>{pick(locale, c.nameFr, c.nameAr)}</option>)}</select>
        </label>
        <label className="block text-sm"><span className="mb-1 block text-slate-700">{t.state}</span>
          <select value={available} onChange={filter(setAvailable)} className={SELECT}><option value="">{t.allStates}</option><option value="true">{t.onSale}</option><option value="false">{t.unavailable}</option></select>
        </label>
      </div>
      <ErrorText error={error} />
      {done && <p role="status" className="text-sm font-semibold text-brand-700">{done}</p>}
      {!data && !error && <p className="text-sm text-slate-500">{t.loading}</p>}
      {data && (
        <div className="rounded-2xl bg-white shadow-sm">
          <p className="border-b border-slate-100 px-4 py-3 text-sm text-slate-500">{data.items.length ? t.count(data.total) : t.none}</p>
          <ul className="divide-y divide-slate-100">
            {data.items.map((p) => (
              <li key={p.id} data-testid="product-row" className={`flex flex-wrap items-center gap-x-4 gap-y-3 p-4 ${p.available ? '' : 'bg-slate-100'}`}>
                <Thumb url={p.imageUrl} off={!p.available} />
                <div className="min-w-0 flex-1 basis-40">
                  <div className={`font-semibold ${p.available ? '' : 'text-slate-600'}`}>{nameOf(p)}{!p.available && <span className="ms-2 inline-block rounded-full bg-slate-300 px-2.5 py-0.5 text-xs font-medium text-slate-800">{t.unavailable}</span>}</div>
                  <div className="text-xs text-slate-500">{pick(locale, p.merchant.displayNameFr, p.merchant.displayNameAr)} · {p.category ? pick(locale, p.category.nameFr, p.category.nameAr) : t.noCategory} · {p.unit}</div>
                </div>
                <div className="font-bold"><bdi>{mad(p.priceCents, locale)}</bdi>{p.compareAtCents && <span className="ms-2 text-xs font-normal text-slate-500 line-through"><bdi>{mad(p.compareAtCents, locale)}</bdi></span>}</div>
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => open(p)} aria-label={`${t.edit} : ${nameOf(p)}`}>{t.edit}</Button>
                  <Button variant={p.available ? 'secondary' : 'primary'} disabled={busy === p.id} onClick={() => toggle(p)} aria-label={`${p.available ? t.hide : t.show} : ${nameOf(p)}`}>{p.available ? t.hide : t.show}</Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-4 text-sm">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t.prev}</Button>
          <span dir="ltr">{page} / {pages}</span>
          <Button variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t.next}</Button>
        </div>
      )}
    </div>
  );
}
