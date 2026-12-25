'use client';

import { use } from 'react';
import { getProductsDict } from '../../../../lib/products-i18n';
import { AdminSpace } from '../../../../components/admin';
import { ProductManager } from '../../../../components/product-manager';

export default function AdminProductsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  return (
    <AdminSpace locale={locale} active="products" title={getProductsDict(locale).title}>
      <ProductManager locale={locale} />
    </AdminSpace>
  );
}
