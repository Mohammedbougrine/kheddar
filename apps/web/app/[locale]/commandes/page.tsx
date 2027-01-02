'use client';

import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { companyText } from '@kheddar/shared';
import { api, session } from '../../../lib/api';
import { mad, pick, type OrderView } from '../../../lib/shop';
import { getShop } from '../../../lib/shop-i18n';
import { OrderBadge, StoreLayout } from '../../../components/store';

export default function OrdersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const t = getShop(locale);
  const router = useRouter();
  const [orders, setOrders] = useState<OrderView[] | null>(null);
  useEffect(() => {
    if (!session()) { router.replace(`/${locale}/login?next=/${locale}/commandes`); return; }
    api<OrderView[]>('/orders/mine').then(setOrders).catch(() => setOrders([]));
  }, [locale, router]);
  return (
    <StoreLayout locale={locale}>
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold text-brand-950">{t.myOrders}</h1>
          <Link href={`/${locale}/entreprise`} className="rounded-xl border border-brand-700/30 bg-white px-4 py-2.5 text-sm font-semibold text-brand-900 hover:bg-brand-50">{companyText(locale).title}</Link>
        </div>
        {orders && !orders.length && <p className="rounded-2xl bg-white p-6 text-slate-600">{t.noOrders}</p>}
        <ul className="space-y-3">
          {orders?.map((o) => (
            <li key={o.id}>
              <Link href={`/${locale}/commandes/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm hover:shadow-md">
                <div>
                  <div className="font-bold text-brand-950" dir="ltr">{o.number}</div>
                  <div className="text-sm text-slate-500">{pick(locale, o.merchant.displayNameFr, o.merchant.displayNameAr)} · {new Date(o.createdAt).toLocaleDateString(locale === 'ar' ? 'ar-MA' : 'fr-MA')}</div>
                </div>
                <div className="flex items-center gap-3"><OrderBadge status={o.status} locale={locale} /><span className="font-bold" dir="ltr">{mad(o.totalCents, locale)}</span></div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </StoreLayout>
  );
}
