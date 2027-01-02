'use client';

import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { companyText, ZONE_LABELS } from '@kheddar/shared';
import { api } from '../../lib/api';
import { pick, type MerchantRef, type Product } from '../../lib/shop';
import { CATEGORY_PHOTOS, HERO_PHOTOS, photo } from '../../lib/photos';
import { getShop } from '../../lib/shop-i18n';
import { Perks, ProductGrid, SectionTitle, StoreLayout, useCategories } from '../../components/store';

export default function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const t = getShop(locale);
  const cats = useCategories();
  const [featured, setFeatured] = useState<Product[] | null>(null);
  const [promos, setPromos] = useState<Product[] | null>(null);
  const [merchants, setMerchants] = useState<(MerchantRef & { _count: { products: number } })[]>([]);
  useEffect(() => {
    api<Product[]>('/products?featured=true&take=10').then(setFeatured).catch(() => setFeatured([]));
    api<Product[]>('/products?promo=true&take=10').then(setPromos).catch(() => setPromos([]));
    api<typeof merchants>('/merchants').then(setMerchants).catch(() => setMerchants([]));
  }, []);

  return (
    <StoreLayout locale={locale}>
      <section className="relative overflow-hidden bg-brand-900 text-white">
        <div className="pointer-events-none absolute -end-24 -top-24 h-80 w-80 rounded-full bg-brand-700/60" />
        <div className="pointer-events-none absolute -bottom-32 end-1/4 h-72 w-72 rounded-full bg-accent-500/10" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:py-16">
          <div>
            <p className="inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-accent-500">{t.heroKicker}</p>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight sm:text-5xl">{t.heroTitle}</h1>
            <p className="mt-4 max-w-xl text-base text-white/85 sm:text-lg">{t.heroSub}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`/${locale}/rayon/${cats[0]?.slug ?? 'fruits'}`} className="rounded-xl bg-accent-500 px-6 py-3 font-semibold text-brand-950 hover:bg-accent-400">{t.shopNow}</Link>
              <a href="#rayons" className="rounded-xl border border-white/30 px-6 py-3 font-semibold hover:bg-white/10">{t.seeCategories}</a>
            </div>
          </div>
          <div className="hidden grid-cols-3 gap-3 lg:grid" aria-hidden="true">
            {HERO_PHOTOS.map((id) => (
              <img key={id} src={photo(id, 300, 300)} alt="" className="aspect-square w-full rounded-3xl bg-white/10 object-cover" />
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6">
        <Perks locale={locale} />

        <section id="rayons">
          <SectionTitle title={t.ourCategories} locale={locale} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {cats.map((c) => (
              <Link key={c.slug} href={`/${locale}/rayon/${c.slug}`} className="group relative flex h-36 items-end overflow-hidden rounded-2xl bg-brand-900 p-4 text-white transition hover:-translate-y-0.5">
                {CATEGORY_PHOTOS[c.slug] && <img src={photo(CATEGORY_PHOTOS[c.slug], 480, 360)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105" />}
                <span className="absolute inset-0 bg-gradient-to-t from-brand-950/90 via-brand-950/30 to-transparent" />
                <span className="relative"><span className="block font-bold">{pick(locale, c.nameFr, c.nameAr)}</span><span className="text-xs text-white/80">{c._count?.products ?? 0} {t.products}</span></span>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <SectionTitle title={t.seasonal} locale={locale} href={`/${locale}/rayon/fruits`} />
          <ProductGrid products={featured} locale={locale} />
        </section>

        <section className="rounded-3xl bg-accent-500 p-6 text-brand-950 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div><h2 className="text-2xl font-extrabold">{t.perkFree}</h2><p className="mt-1">{t.perkCod} · {t.perkSlots}</p></div>
            <span className="text-6xl" aria-hidden="true">🛵</span>
          </div>
        </section>

        <section>
          <SectionTitle title={t.promos} locale={locale} />
          <ProductGrid products={promos} locale={locale} />
        </section>

        <section>
          <SectionTitle title={t.ourMerchants} locale={locale} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {merchants.map((m) => (
              <Link key={m.id} href={`/${locale}/boutique/${m.id}`} className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm hover:shadow-md">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-900 text-2xl font-extrabold text-accent-500">{m.displayNameFr[0]}</span>
                <span>
                  <span className="block font-bold text-brand-950">{pick(locale, m.displayNameFr, m.displayNameAr)}</span>
                  <span className="text-sm text-slate-500">{ZONE_LABELS[m.zone][locale === 'ar' ? 'ar' : 'fr']} · {m._count.products} {t.products}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <SectionTitle title={t.howTitle} locale={locale} />
          <div className="grid gap-4 md:grid-cols-3">
            {[['🛒', t.how1, t.how1d], ['🏪', t.how2, t.how2d], ['🛵', t.how3, t.how3d]].map(([e, h, d], i) => (
              <div key={h} className="rounded-2xl bg-white p-5 shadow-sm">
                <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-500 font-bold text-brand-950">{i + 1}</span><span className="text-3xl">{e}</span></div>
                <h3 className="mt-3 text-lg font-bold text-brand-950">{h}</h3>
                <p className="mt-1 text-sm text-slate-600">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <div className="max-w-2xl"><h2 className="text-2xl font-extrabold text-brand-950">{companyText(locale).title}</h2><p className="mt-1 text-slate-600">{companyText(locale).intro}</p></div>
          <Link href={`/${locale}/entreprise`} className="rounded-xl bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-800">{companyText(locale).start}</Link>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-brand-900 p-6 text-white sm:p-8">
          <div><h2 className="text-2xl font-extrabold">{t.partnerTitle}</h2><p className="mt-1 text-white/80">{t.partnerSub}</p></div>
          <div className="flex flex-wrap gap-3">
            <Link href={`/${locale}/partner?kind=MERCHANT`} className="rounded-xl bg-accent-500 px-5 py-3 font-semibold text-brand-950 hover:bg-accent-400">{t.becomeMerchant}</Link>
            <Link href={`/${locale}/partner?kind=COURIER`} className="rounded-xl border border-white/30 px-5 py-3 font-semibold hover:bg-white/10">{t.becomeCourier}</Link>
          </div>
        </section>
      </div>
    </StoreLayout>
  );
}
