'use client';

import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { api } from '../../../../lib/api';
import { pick, type Product } from '../../../../lib/shop';
import { getShop } from '../../../../lib/shop-i18n';
import { ProductGrid, StoreLayout, useCategories } from '../../../../components/store';

export default function CategoryPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = use(params);
  const t = getShop(locale);
  const cats = useCategories();
  const cat = cats.find((c) => c.slug === slug);
  const [products, setProducts] = useState<Product[] | null>(null);
  useEffect(() => { setProducts(null); api<Product[]>(`/products?category=${encodeURIComponent(slug)}`).then(setProducts).catch(() => setProducts([])); }, [slug]);
  return (
    <StoreLayout locale={locale}>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <h2 className="mb-2 text-sm font-semibold uppercase text-slate-500">{t.ourCategories}</h2>
          <ul className="space-y-1">
            {cats.map((c) => (
              <li key={c.slug}><Link href={`/${locale}/rayon/${c.slug}`} className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm ${c.slug === slug ? 'bg-brand-900 font-semibold text-white' : 'hover:bg-white'}`}>
                <span>{c.emoji} {pick(locale, c.nameFr, c.nameAr)}</span><span className="text-xs opacity-70">{c._count?.products}</span>
              </Link></li>
            ))}
          </ul>
        </aside>
        <section>
          <h1 className="mb-4 text-2xl font-extrabold text-brand-950">{cat ? `${cat.emoji} ${pick(locale, cat.nameFr, cat.nameAr)}` : '…'}</h1>
          <ProductGrid products={products} locale={locale} />
        </section>
      </div>
    </StoreLayout>
  );
}
