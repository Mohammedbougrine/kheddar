'use client';

import { useCallback, useEffect, useState } from 'react';
import { MAX_PRICE_CENTS, MIN_PRICE_CENTS, adjustPriceCents } from '@kheddar/shared';
import { api } from '../lib/api';
import { getPriceDict, type PriceDict } from '../lib/price-i18n';
import { mad, n, pick, type MerchantRef, type Product } from '../lib/shop';
import { Button, Card, ErrorText, Field } from './ui';

type Change = { id: string; oldPriceCents: string | null; newPriceCents: string; newCompareAtCents: string | null; actorRole: string; note: string | null; createdAt: string };
type Draft = { price: string; old: string };

/** « 12,50 » -> 1250 ; NaN si la saisie n'est pas un montant. */
const cents = (v: string) => (/^\d+([.,]\d{1,2})?$/.test(v.trim()) ? Math.round(Number(v.trim().replace(',', '.')) * 100) : NaN);
const text = (c: string | null) => (c ? String(n(c) / 100) : '');
const draftOf = (p: Product): Draft => ({ price: text(p.priceCents), old: text(p.compareAtCents) });

function History({ url, locale, t }: { url: string; locale: string; t: PriceDict }) {
  const [list, setList] = useState<Change[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<Change[]>(url).then(setList).catch((e) => setError(e.message)); }, [url]);
  if (error) return <ErrorText error={error} />;
  if (!list) return null;
  if (!list.length) return <p className="text-sm text-slate-500">{t.noHistory}</p>;
  return (
    <ol className="space-y-1.5 text-sm" data-testid="price-history">
      {list.map((c) => (
        <li key={c.id} className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-slate-500">{new Date(c.createdAt).toLocaleString(locale === 'ar' ? 'ar-MA' : 'fr-MA', { dateStyle: 'short', timeStyle: 'short' })}</span>
          {c.oldPriceCents === null
            ? <span>{t.created} : <b dir="ltr">{mad(c.newPriceCents, locale)}</b></span>
            : <span><bdi>{mad(c.oldPriceCents, locale)}</bdi> {locale === 'ar' ? '←' : '→'} <b><bdi>{mad(c.newPriceCents, locale)}</bdi></b></span>}
          {c.newCompareAtCents && <span className="text-slate-500">({t.crossed} <bdi>{mad(c.newCompareAtCents, locale)}</bdi>)</span>}
          <span className="text-slate-500">{c.actorRole === 'ADMIN' ? t.byAdmin : t.byMerchant}{c.note ? ` : ${c.note}` : ''}</span>
        </li>
      ))}
    </ol>
  );
}

/** Gestion des prix : le commerçant pour ses produits, KHEddAR (admin) pour tous, avec un motif obligatoire. */
export function PriceManager({ locale, admin = false }: { locale: string; admin?: boolean }) {
  const t = getPriceDict(locale);
  const base = admin ? '/admin' : '/merchant';
  const [products, setProducts] = useState<Product[] | null>(null);
  const [merchants, setMerchants] = useState<MerchantRef[]>([]);
  const [merchant, setMerchant] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [paging, setPaging] = useState({ total: 0, pageSize: 50 });
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [percent, setPercent] = useState('');
  const [note, setNote] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  // Le back-office cherche côté serveur (tous les commerçants) ; le commerçant filtre sa propre liste.
  const query = admin ? search.trim() : '';
  const fetchProducts = useCallback(async () => {
    if (!admin) return { items: await api<Product[]>('/merchant/products'), total: 0, pageSize: 50 };
    return api<{ items: Product[]; total: number; pageSize: number }>(`/admin/products?${new URLSearchParams({ q: query, merchant, page: String(page) })}`);
  }, [admin, query, merchant, page]);

  useEffect(() => {
    let stale = false; // une réponse lente ne doit pas remplacer une recherche plus récente
    const timer = setTimeout(() => {
      fetchProducts().then((r) => { if (!stale) { setProducts(r.items); setPaging(r); } }).catch((e) => { if (!stale) setError(e.message); });
    }, query ? 250 : 0);
    return () => { stale = true; clearTimeout(timer); };
  }, [fetchProducts, query, version]);
  useEffect(() => { if (admin) api<MerchantRef[]>('/admin/merchants').then(setMerchants).catch((e) => setError(e.message)); }, [admin]);

  const s = search.trim().toLowerCase();
  const shown = (products ?? []).filter((p) => admin || !s || p.nameFr.toLowerCase().includes(s) || p.nameAr?.includes(s));
  // On n'agit que sur ce qui est visible à l'écran.
  const selection = shown.filter((p) => picked.has(p.id));
  const pct = /^[+-]?\d+([.,]\d)?$/.test(percent.trim()) ? Number(percent.trim().replace(',', '.')) : NaN;
  const pctOk = pct >= -90 && pct <= 200 && pct !== 0;

  function filter(change: () => void) { change(); setPage(1); setPicked(new Set()); }
  function toggle(id: string) { const next = new Set(picked); if (!next.delete(id)) next.add(id); setPicked(next); }

  async function run(action: () => Promise<string>) {
    setError(null); setDone(null);
    if (admin && note.trim().length < 3) { setError(t.reasonMissing); return; }
    setBusy(true);
    try { setDone(await action()); setVersion((v) => v + 1); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const reason = admin ? { note: note.trim() } : {};

  function saveOne(p: Product, d: Draft) {
    const priceCents = cents(d.price);
    const compareAtCents = d.old.trim() ? cents(d.old) : 0;
    if (!(priceCents >= MIN_PRICE_CENTS && priceCents <= MAX_PRICE_CENTS)) { setDone(null); setError(t.badPrice); return; }
    if (d.old.trim() && !(compareAtCents > priceCents && compareAtCents <= MAX_PRICE_CENTS)) { setDone(null); setError(t.badOld); return; }
    run(async () => {
      const updated = await api<Product>(admin ? `/admin/products/${p.id}/price` : `/merchant/products/${p.id}`, { method: 'PATCH', body: { priceCents, compareAtCents, ...reason } });
      setProducts((list) => list?.map((x) => (x.id === p.id ? updated : x)) ?? null);
      setDrafts(({ [p.id]: _, ...rest }) => rest);
      return t.saved;
    });
  }
  function applyBulk() {
    if (!pctOk) { setDone(null); setError(t.badPercent); return; }
    run(async () => {
      const r = await api<{ updated: number }>(`${base}/prices/bulk`, { body: { productIds: selection.map((p) => p.id), percent: pct, ...reason } });
      const ids = new Set(selection.map((p) => p.id));
      setProducts((list) => list?.map((x) => (ids.has(x.id) ? { ...x, priceCents: String(adjustPriceCents(n(x.priceCents), pct)) } : x)) ?? null);
      setDrafts({}); setPicked(new Set()); setPercent('');
      return t.savedMany(r.updated);
    });
  }

  const input = 'min-h-11 w-24 rounded-xl border border-slate-300 bg-white px-3 text-base outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20';
  const pages = Math.max(1, Math.ceil(paging.total / paging.pageSize));
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">{admin ? t.introAdmin : t.introMerchant}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t.search} type="search" value={search} onChange={(e) => filter(() => setSearch(e.target.value))} />
        {admin && (
          <label className="block text-sm"><span className="mb-1 block text-slate-700">{t.merchant}</span>
            <select value={merchant} onChange={(e) => filter(() => setMerchant(e.target.value))} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3">
              <option value="">{t.allMerchants}</option>{merchants.map((m) => <option key={m.id} value={m.id}>{pick(locale, m.displayNameFr, m.displayNameAr)}</option>)}
            </select>
          </label>
        )}
        {admin && <div className="sm:col-span-2"><Field label={t.reason} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} /></div>}
      </div>

      {selection.length > 0 && (
        <Card className="space-y-2 border-brand-600">
          <div className="flex flex-wrap items-end gap-3">
            <span className="pb-3 font-semibold text-brand-950">{t.selected(selection.length)}</span>
            <Field label={t.percent} value={percent} onChange={(e) => setPercent(e.target.value)} inputMode="text" dir="ltr" />
            <Button disabled={busy || !percent.trim()} onClick={applyBulk}>{t.apply}</Button>
          </div>
          <p className="text-xs text-slate-500">{t.rounding}</p>
        </Card>
      )}
      <ErrorText error={error} />
      {done && <p role="status" className="text-sm font-semibold text-brand-700">{done}</p>}

      <div className="rounded-2xl bg-white shadow-sm">
        <label className="flex min-h-11 items-center gap-3 border-b border-slate-100 px-4 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={shown.length > 0 && selection.length === shown.length} onChange={(e) => setPicked(new Set(e.target.checked ? shown.map((p) => p.id) : []))} />
          {t.selectAll}
          {admin && <span className="ms-auto text-slate-500">{t.count(paging.total)}</span>}
        </label>
        {products && !shown.length && <p className="p-4 text-sm text-slate-500">{t.none}</p>}
        <ul className="divide-y divide-slate-100">
          {shown.map((p) => {
            const saved = draftOf(p);
            const d = drafts[p.id] ?? saved;
            const dirty = d.price !== saved.price || d.old !== saved.old;
            const set = (patch: Partial<Draft>) => setDrafts({ ...drafts, [p.id]: { ...d, ...patch } });
            const preview = picked.has(p.id) && pctOk ? adjustPriceCents(n(p.priceCents), pct) : null;
            const name = pick(locale, p.nameFr, p.nameAr);
            return (
              <li key={p.id} className="space-y-3 p-4" data-testid="price-row">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  <input type="checkbox" className="h-5 w-5" aria-label={name} checked={picked.has(p.id)} onChange={() => toggle(p.id)} />
                  <div className="min-w-0 flex-1 basis-40">
                    <div className="font-semibold">{name}</div>
                    <div className="text-xs text-slate-500">{admin && <>{pick(locale, p.merchant.displayNameFr, p.merchant.displayNameAr)} · </>}{p.unit}{!p.available && <> · {t.unavailable}</>}</div>
                    {preview !== null && <div className="text-sm font-semibold text-brand-700" data-testid="price-preview"><bdi>{mad(p.priceCents, locale)}</bdi> {locale === 'ar' ? '←' : '→'} <bdi>{mad(preview, locale)}</bdi></div>}
                  </div>
                  <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); saveOne(p, d); }}>
                    <label className="text-xs text-slate-600"><span className="mb-1 block">{t.price}</span><input className={`${input} font-bold`} dir="ltr" inputMode="decimal" value={d.price} onChange={(e) => set({ price: e.target.value })} /></label>
                    <label className="text-xs text-slate-600"><span className="mb-1 block">{t.oldPrice}</span><input className={input} dir="ltr" inputMode="decimal" value={d.old} onChange={(e) => set({ old: e.target.value })} /></label>
                    <Button disabled={!dirty || busy}>{t.save}</Button>
                    <button type="button" className="min-h-11 text-sm font-semibold text-brand-700 hover:underline" onClick={() => setOpen(open === p.id ? null : p.id)}>{open === p.id ? t.hide : t.history}</button>
                  </form>
                </div>
                {open === p.id && <div className="rounded-xl bg-brand-50 p-3"><History key={version} url={`${base}/products/${p.id}/prices`} locale={locale} t={t} /></div>}
              </li>
            );
          })}
        </ul>
      </div>
      {admin && pages > 1 && (
        <div className="flex items-center justify-center gap-4 text-sm">
          <Button variant="secondary" disabled={page <= 1} onClick={() => { setPage(page - 1); setPicked(new Set()); }}>{t.prev}</Button>
          <span dir="ltr">{page} / {pages}</span>
          <Button variant="secondary" disabled={page >= pages} onClick={() => { setPage(page + 1); setPicked(new Set()); }}>{t.next}</Button>
        </div>
      )}
    </div>
  );
}
