'use client';

import { use } from 'react';
import { getPriceDict } from '../../../../lib/price-i18n';
import { AdminSpace } from '../../../../components/admin';
import { PriceManager } from '../../../../components/price-manager';

export default function AdminPricesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  return (
    <AdminSpace locale={locale} active="prices" title={getPriceDict(locale).title}>
      <PriceManager locale={locale} admin />
    </AdminSpace>
  );
}
