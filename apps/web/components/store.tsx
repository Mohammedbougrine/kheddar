'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { ZONES, ZONE_LABELS, placeLabel, ORDER_TRACKING_STEPS, type Zone } from '@kheddar/shared';
import { api, session } from '../lib/api';
import { addToCart, cartCount, cartSubtotal, discount, mad, openPlaceDialog, pick, setQty, useCart, usePlace, type Category, type OrderView, type Product } from '../lib/shop';
import { getShop, ORDER_STATUS } from '../lib/shop-i18n';
import { Logo } from './logo';
import { PlaceDialog } from './place';
import { IconCart, IconCheck, IconClock, IconMinus, IconPin, IconPlus, IconSearch, IconTruck, IconUser, IconCash, IconStore } from './icons';

/** Rayons, chargés une fois par page. */
export function useCategories() {
  const [cats, setCats] = useState<Category[]>([]);
  useEffect(() => { api<Category[]>('/categories').then(setCats).catch(() => setCats([])); }, []);
  return cats;
}

function Header({ locale }: { locale: string }) {
  const t = getShop(locale);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const cart = useCart();
  const [place] = usePlace();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [logged, setLogged] = useState(false);
  const cats = useCategories();
  useEffect(() => setLogged(!!session()), []);
  const other = locale === 'ar' ? 'fr' : 'ar';
  const qs = params.toString();

  return (
    <header className="sticky top-0 z-30 shadow-sm">
      <div className="bg-brand-950 text-xs text-white/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-1.5 sm:px-6">
          <span className="truncate">{t.perkFree} · {t.perkCod}</span>
          <Link href={`/${other}${pathname.slice(3)}${qs ? `?${qs}` : ''}`} className="shrink-0 rounded-full border border-white/25 px-2.5 py-0.5 hover:bg-white/10">{other === 'ar' ? 'العربية' : 'Français'}</Link>
        </div>
      </div>
      <div className="bg-brand-900 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap sm:px-6">
          <Link href={`/${locale}`} aria-label="KHEddAR" className="shrink-0"><Logo size={36} /></Link>
          <form className="order-last flex w-full min-w-0 sm:order-none sm:flex-1" onSubmit={(e) => { e.preventDefault(); router.push(`/${locale}/recherche?q=${encodeURIComponent(q)}`); }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} aria-label={t.searchBtn} className="min-h-11 w-full min-w-0 rounded-s-xl border-0 bg-white px-4 text-sm text-slate-900 outline-none" />
            <button aria-label={t.searchBtn} className="rounded-e-xl bg-accent-500 px-4 text-brand-950 hover:bg-accent-400"><IconSearch /></button>
          </form>
          <button type="button" onClick={openPlaceDialog} data-testid="place-button" className="order-last flex w-full items-center gap-2 rounded-xl bg-brand-800 px-3 py-2 text-start text-sm hover:bg-brand-700 sm:order-none sm:w-auto sm:max-w-52">
            <IconPin /><span className="min-w-0 truncate"><span className="text-white/70 sm:block sm:text-xs">{t.deliverTo} </span><span className="font-semibold">{place ? placeLabel(place, locale === 'ar' ? 'ar' : 'fr') : t.selectQuarter}</span></span>
          </button>
          <Link href={logged ? `/${locale}/commandes` : `/${locale}/login?next=/${locale}/commandes`} className="ms-auto flex items-center gap-1.5 rounded-xl px-2 py-2 text-sm hover:bg-white/10 sm:ms-0">
            <IconUser /><span className="hidden md:inline">{logged ? t.myOrders : t.login}</span>
          </Link>
          <Link href={`/${locale}/panier`} className="relative flex items-center gap-2 rounded-xl bg-accent-500 px-3 py-2 text-sm font-semibold text-brand-950 hover:bg-accent-400" data-testid="cart-button">
            <IconCart />
            <span className="hidden sm:inline" dir="ltr">{mad(cartSubtotal(cart), locale)}</span>
            {cartCount(cart) > 0 && <span className="absolute -end-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] text-white">{cartCount(cart)}</span>}
          </Link>
        </div>
      </div>
      <nav className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-2 text-sm sm:px-6">
          {cats.map((c) => {
            const active = pathname.endsWith(`/rayon/${c.slug}`);
            return (
              <Link key={c.slug} href={`/${locale}/rayon/${c.slug}`} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 ${active ? 'bg-brand-900 text-white' : 'text-slate-700 hover:bg-brand-50'}`}>
                <span>{c.emoji}</span>{pick(locale, c.nameFr, c.nameAr)}
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}

function Footer({ locale }: { locale: string }) {
  const t = getShop(locale);
  const zl = (z: Zone) => ZONE_LABELS[z][locale === 'ar' ? 'ar' : 'fr'];
  return (
    <footer className="mt-16 bg-brand-950 text-sm text-white/80">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <Logo size={40} tagline={locale === 'ar' ? 'اطلب • اشترِ • استلم' : true} />
          <p className="mt-3 text-white/70">{t.heroSub}</p>
        </div>
        <div>
          <h3 className="mb-3 font-semibold text-white">{t.footerZones}</h3>
          <ul className="space-y-1">{ZONES.map((z) => <li key={z}>{zl(z)}</li>)}</ul>
        </div>
        <div>
          <h3 className="mb-3 font-semibold text-white">{t.footerSpaces}</h3>
          <ul className="space-y-1">
            <li><Link className="hover:text-accent-500" href={`/${locale}/marchand`}>{t.merchantSpace}</Link></li>
            <li><Link className="hover:text-accent-500" href={`/${locale}/livreur`}>{t.courierSpace}</Link></li>
            <li><Link className="hover:text-accent-500" href={`/${locale}/local`}>{t.hubSpace}</Link></li>
            <li><Link className="hover:text-accent-500" href={`/${locale}/admin`}>{t.admin}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 font-semibold text-white">{t.footerHelp}</h3>
          <ul className="space-y-1">
            <li>{t.perkCod}</li>
            <li>{t.perkFree}</li>
            <li><Link className="hover:text-accent-500" href={`/${locale}/partner?kind=MERCHANT`}>{t.becomeMerchant}</Link></li>
            <li><Link className="hover:text-accent-500" href={`/${locale}/partner?kind=COURIER`}>{t.becomeCourier}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-white/50">© {new Date().getFullYear()} KHEddAR — {t.rights}</div>
    </footer>
  );
}

/** Gabarit de la boutique client : en-tête (recherche, zone, panier), rayons, pied de page. */
export function StoreLayout({ locale, children }: { locale: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-brand-50/60">
      <Suspense><Header locale={locale} /></Suspense>
      <PlaceDialog locale={locale} />
      <main className="flex-1">{children}</main>
      <Footer locale={locale} />
    </div>
  );
}

export function Perks({ locale }: { locale: string }) {
  const t = getShop(locale);
  const items = [[<IconTruck key="t" />, t.perkFree], [<IconCash key="c" />, t.perkCod], [<IconClock key="s" />, t.perkSlots], [<IconStore key="l" />, t.perkLocal]] as const;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map(([icon, label]) => (
        <div key={label} className="flex items-center gap-3 rounded-2xl bg-white p-3 text-sm font-medium text-brand-950 shadow-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-800">{icon}</span>{label}
        </div>
      ))}
    </div>
  );
}

export function ProductVisual({ p, size = 'md' }: { p: { emoji: string | null; imageUrl?: string | null; nameFr: string }; size?: 'md' | 'lg' }) {
  const h = size === 'lg' ? 'h-72 sm:h-96 text-9xl' : 'h-36 sm:h-44 text-6xl';
  const [broken, setBroken] = useState(false);
  if (p.imageUrl && !broken) {
    const src = size === 'lg' ? p.imageUrl.replace('w=640&h=480', 'w=1200&h=900') : p.imageUrl;
    return <img src={src} alt={p.nameFr} loading="lazy" decoding="async" onError={() => setBroken(true)} className={`${h} w-full rounded-xl bg-slate-100 object-cover`} />;
  }
  return <div className={`${h} flex w-full items-center justify-center rounded-xl bg-gradient-to-br from-brand-50 to-accent-400/20`} aria-hidden="true">{p.emoji ?? '🛒'}</div>;
}

export function ProductCard({ p, locale }: { p: Product; locale: string }) {
  const t = getShop(locale);
  const cart = useCart();
  const line = cart.lines.find((l) => l.productId === p.id);
  const off = discount(p);
  return (
    <div className="group relative flex flex-col rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm transition hover:shadow-md" data-testid="product-card">
      {off > 0 && <span className="absolute start-4 top-4 z-10 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">-{off}%</span>}
      <Link href={`/${locale}/produit/${p.id}`} className="block"><ProductVisual p={p} /></Link>
      <div className="mt-3 flex flex-1 flex-col">
        <Link href={`/${locale}/produit/${p.id}`} className="font-semibold leading-snug text-brand-950 hover:underline">{pick(locale, p.nameFr, p.nameAr)}</Link>
        <span className="text-xs text-slate-500">{p.unit} · {pick(locale, p.merchant.displayNameFr, p.merchant.displayNameAr)}</span>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div dir="ltr" className={locale === 'ar' ? 'text-end' : ''}>
            <div className="text-lg font-extrabold text-brand-800">{mad(p.priceCents, locale)}</div>
            {off > 0 && <div className="text-xs text-slate-400 line-through">{mad(p.compareAtCents, locale)}</div>}
          </div>
          {line ? (
            <QtyStepper qty={line.quantity} onChange={(q) => setQty(p.id, q)} />
          ) : (
            <button onClick={() => addToCart(p, 1, (m) => window.confirm(t.replaceCart(m)))} className="flex items-center gap-1 rounded-xl bg-brand-700 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-800" aria-label={`${t.addToCart} ${p.nameFr}`}>
              <IconPlus size={16} />{t.add}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function QtyStepper({ qty, onChange }: { qty: number; onChange: (q: number) => void }) {
  return (
    <div className="flex items-center rounded-xl border border-brand-700/30 bg-brand-50" dir="ltr">
      <button className="p-2 text-brand-800" aria-label="-1" onClick={() => onChange(qty - 1)}><IconMinus size={16} /></button>
      <span className="min-w-7 text-center text-sm font-bold" data-testid="qty">{qty}</span>
      <button className="p-2 text-brand-800" aria-label="+1" onClick={() => onChange(qty + 1)}><IconPlus size={16} /></button>
    </div>
  );
}

export function ProductGrid({ products, locale, empty }: { products: Product[] | null; locale: string; empty?: string }) {
  if (!products) return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{Array.from({ length: 10 }, (_, i) => <div key={i} className="h-64 animate-pulse rounded-2xl bg-white" />)}</div>;
  if (!products.length) return <p className="rounded-2xl bg-white p-6 text-slate-600">{empty ?? getShop(locale).noProducts}</p>;
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{products.map((p) => <ProductCard key={p.id} p={p} locale={locale} />)}</div>;
}

export function OrderBadge({ status, locale }: { status: string; locale: string }) {
  const s = ORDER_STATUS[status];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${s?.cls ?? ''}`}>{s ? s[locale === 'ar' ? 'ar' : 'fr'] : status}</span>;
}

/** Suivi visuel : étapes de la commande jusqu'à la livraison. */
export function OrderTimeline({ order, locale }: { order: OrderView; locale: string }) {
  const failed = ['REJECTED', 'CANCELLED', 'UNDELIVERED'].includes(order.status);
  const reached = new Set(order.events.map((e) => e.toStatus));
  const at = (s: string) => order.events.find((e) => e.toStatus === s)?.createdAt;
  const steps = ORDER_TRACKING_STEPS.filter((s) => s !== 'IN_SHUTTLE' || reached.has('IN_SHUTTLE') || !failed);
  return (
    <ol className="space-y-3">
      {steps.map((s) => {
        const done = reached.has(s);
        const time = at(s);
        return (
          <li key={s} className="flex items-start gap-3">
            <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${done ? 'bg-brand-700 text-white' : 'border-2 border-slate-300 bg-white'}`}>{done && <IconCheck size={14} />}</span>
            <div className={done ? 'text-brand-950' : 'text-slate-400'}>
              <div className="font-medium">{ORDER_STATUS[s][locale === 'ar' ? 'ar' : 'fr']}</div>
              {time && <div className="text-xs text-slate-500" dir="ltr">{new Date(time).toLocaleString(locale === 'ar' ? 'ar-MA' : 'fr-MA', { dateStyle: 'short', timeStyle: 'short' })}</div>}
            </div>
          </li>
        );
      })}
      {failed && (
        <li className="flex items-start gap-3 text-red-700">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">✕</span>
          <div><div className="font-medium">{ORDER_STATUS[order.status][locale === 'ar' ? 'ar' : 'fr']}</div>{order.cancelReason && <div className="text-xs">{order.cancelReason}</div>}</div>
        </li>
      )}
    </ol>
  );
}

export function SectionTitle({ title, href, locale }: { title: string; href?: string; locale: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <h2 className="text-xl font-extrabold text-brand-950 sm:text-2xl">{title}</h2>
      {href && <Link href={href} className="text-sm font-semibold text-brand-700 hover:underline">{getShop(locale).seeAll} {locale === 'ar' ? '←' : '→'}</Link>}
    </div>
  );
}
