'use client';

import { use, useEffect, useState } from 'react';
import { ZONE_LABELS } from '@kheddar/shared';
import { api } from '../../../../lib/api';
import { pick, type MerchantRef, type Product } from '../../../../lib/shop';
import { getShop } from '../../../../lib/shop-i18n';
import { ProductGrid, StoreLayout } from '../../../../components/store';

export default function MerchantPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = use(params);
  const t = getShop(locale);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [m, setM] = useState<MerchantRef | null>(null);
  useEffect(() => {
    api<Product[]>(`/products?merchant=${id}`).then(setProducts).catch(() => setProducts([]));
    api<MerchantRef[]>('/merchants').then((all) => setM(all.find((x) => x.id === id) ?? null)).catch(() => {});
  }, [id]);
  return (
    <StoreLayout locale={locale}>
      <div className="bg-brand-900 text-white">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-8 sm:px-6">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-500 text-3xl font-extrabold text-brand-950">{m?.displayNameFr[0] ?? '…'}</span>
          <div>
            <h1 className="text-2xl font-extrabold">{m ? pick(locale, m.displayNameFr, m.displayNameAr) : '…'}</h1>
            {m && <p className="text-white/80">{ZONE_LABELS[m.zone][locale === 'ar' ? 'ar' : 'fr']} · {products?.length ?? 0} {t.products}</p>}
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6"><ProductGrid products={products} locale={locale} /></div>
    </StoreLayout>
  );
}
