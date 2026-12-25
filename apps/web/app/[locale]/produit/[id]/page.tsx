'use client';

import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { api } from '../../../../lib/api';
import { addToCart, discount, mad, pick, setQty, useCart, type Product } from '../../../../lib/shop';
import { getShop } from '../../../../lib/shop-i18n';
import { ProductGrid, ProductVisual, QtyStepper, StoreLayout } from '../../../../components/store';

export default function ProductPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = use(params);
  const t = getShop(locale);
  const cart = useCart();
  const [p, setP] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[] | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    api<Product>(`/products/${id}`).then((x) => {
      setP(x);
      if (x.category) api<Product[]>(`/products?category=${x.category.slug}&take=6`).then((r) => setRelated(r.filter((y) => y.id !== x.id).slice(0, 5)));
    }).catch(() => setMissing(true));
  }, [id]);
  const line = cart.lines.find((l) => l.productId === id);
  return (
    <StoreLayout locale={locale}>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {missing && <p className="rounded-2xl bg-white p-6">{t.noProducts}</p>}
        {p && (
          <>
            <nav className="mb-4 text-sm text-slate-500">
              <Link href={`/${locale}`} className="hover:underline">KHEddAR</Link>
              {p.category && <> / <Link href={`/${locale}/rayon/${p.category.slug}`} className="hover:underline">{pick(locale, p.category.nameFr, p.category.nameAr)}</Link></>}
            </nav>
            <div className="grid gap-6 rounded-3xl bg-white p-4 shadow-sm md:grid-cols-2 md:p-6">
              <ProductVisual p={p} size="lg" />
              <div>
                <h1 className="text-3xl font-extrabold text-brand-950">{pick(locale, p.nameFr, p.nameAr)}</h1>
                {locale !== 'ar' && p.nameAr && <p className="mt-1 text-lg text-slate-500" dir="rtl">{p.nameAr}</p>}
                <p className="mt-2 text-sm text-slate-600">{p.unit}</p>
                <div className="mt-4 flex items-baseline gap-3" dir="ltr">
                  <span className="text-3xl font-extrabold text-brand-800">{mad(p.priceCents, locale)}</span>
                  {discount(p) > 0 && <><span className="text-slate-400 line-through">{mad(p.compareAtCents, locale)}</span><span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">-{discount(p)}%</span></>}
                </div>
                {(p.descriptionFr || p.descriptionAr) && <p className="mt-4 text-slate-700">{pick(locale, p.descriptionFr ?? '', p.descriptionAr)}</p>}
                <p className="mt-4 text-sm">{t.soldBy} <Link className="font-semibold text-brand-700 hover:underline" href={`/${locale}/boutique/${p.merchant.id}`}>{pick(locale, p.merchant.displayNameFr, p.merchant.displayNameAr)}</Link></p>
                <div className="mt-6 flex items-center gap-3">
                  {!p.available ? <span className="flex min-h-12 items-center rounded-xl bg-slate-200 px-6 font-semibold text-slate-600">{t.unavailable}</span> : line ? <QtyStepper qty={line.quantity} onChange={(q) => setQty(p.id, q)} /> : (
                    <button onClick={() => addToCart(p, 1, (m) => window.confirm(t.replaceCart(m)))} className="min-h-12 rounded-xl bg-brand-700 px-6 font-semibold text-white hover:bg-brand-800">{t.addToCart}</button>
                  )}
                  {line && <Link href={`/${locale}/panier`} className="min-h-12 rounded-xl bg-accent-500 px-6 py-3 font-semibold text-brand-950 hover:bg-accent-400">{t.cart}</Link>}
                </div>
                <ul className="mt-6 space-y-1 text-sm text-slate-600"><li>✓ {t.perkCod}</li><li>✓ {t.perkFree}</li><li>✓ {t.perkSlots}</li></ul>
              </div>
            </div>
            {related && related.length > 0 && <section className="mt-10"><h2 className="mb-4 text-xl font-extrabold text-brand-950">{pick(locale, p.category!.nameFr, p.category!.nameAr)}</h2><ProductGrid products={related} locale={locale} /></section>}
          </>
        )}
      </div>
    </StoreLayout>
  );
}
