'use client';

import { Suspense, use, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '../../../lib/api';
import type { Product } from '../../../lib/shop';
import { getShop } from '../../../lib/shop-i18n';
import { ProductGrid, StoreLayout } from '../../../components/store';

function Results({ locale }: { locale: string }) {
  const q = useSearchParams().get('q') ?? '';
  const [products, setProducts] = useState<Product[] | null>(null);
  useEffect(() => { setProducts(null); api<Product[]>(`/products?q=${encodeURIComponent(q)}`).then(setProducts).catch(() => setProducts([])); }, [q]);
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <h1 className="mb-4 text-2xl font-extrabold text-brand-950">{getShop(locale).resultsFor} « {q} »</h1>
      <ProductGrid products={products} locale={locale} />
    </div>
  );
}

export default function SearchPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  return <StoreLayout locale={locale}><Suspense><Results locale={locale} /></Suspense></StoreLayout>;
}
