'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { session, token } from '../lib/api';
import { getDict } from '../app/dictionaries';
import { Logo } from './logo';

export type NavItem = { label: string; href?: string; active?: boolean; soon?: boolean; icon: ReactNode };

/**
 * Gabarit commun : bandeau vert KHEddAR, puis contenu. Avec `nav`, barre latérale verte
 * (espace commerçant / back-office) qui devient une barre d'onglets défilante sur téléphone.
 */
export function Shell({ locale, title, requireAuth = true, nav, children }: { locale: string; title: string; requireAuth?: boolean; nav?: NavItem[]; children: ReactNode }) {
  const t = getDict(locale);
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [ready, setReady] = useState(!requireAuth);
  const [loggedIn, setLoggedIn] = useState(false);
  const other = locale === 'ar' ? 'fr' : 'ar';
  const qs = search.toString();

  useEffect(() => {
    const s = session();
    setLoggedIn(!!s);
    if (requireAuth && !s) {
      router.replace(`/${locale}/login?next=${encodeURIComponent(pathname + (qs ? `?${qs}` : ''))}`);
    } else setReady(true);
  }, [requireAuth, locale, router, pathname, qs]);

  const header = (
    <header className="bg-brand-900 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href={`/${locale}`} aria-label="KHEddAR"><Logo size={36} /></Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href={`/${other}${pathname.slice(3)}${qs ? `?${qs}` : ''}`} className="rounded-full border border-white/30 px-3 py-1 hover:bg-white/10">
            {other === 'ar' ? 'العربية' : 'Français'}
          </Link>
          {loggedIn && (
            <button className="text-white/80 hover:text-white" onClick={() => { token.clear(); router.replace(`/${locale}`); }}>{t.logout}</button>
          )}
        </nav>
      </div>
    </header>
  );

  if (!nav) {
    return (
      <div className="min-h-screen">
        {header}
        <main className="mx-auto max-w-5xl p-4 sm:p-6">
          <h1 className="mb-5 text-2xl font-bold text-brand-950">{title}</h1>
          {ready ? children : null}
        </main>
      </div>
    );
  }

  const items = nav.map((n) => {
    const cls = `flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${n.active ? 'bg-accent-500 font-semibold text-brand-950' : n.soon ? 'cursor-default text-white/40' : 'text-white/85 hover:bg-white/10'}`;
    const inner = (<>{n.icon}<span>{n.label}</span>{n.soon && <span className="ms-auto hidden rounded bg-white/10 px-1.5 text-[10px] lg:inline">{t.comingSoon}</span>}</>);
    return n.href && !n.soon ? <Link key={n.label} href={n.href} className={cls}>{inner}</Link> : <span key={n.label} className={cls}>{inner}</span>;
  });

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="bg-brand-900 text-white lg:min-h-screen">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:block lg:px-5 lg:py-6">
          <Link href={`/${locale}`} aria-label="KHEddAR"><Logo size={36} /></Link>
          <div className="flex items-center gap-3 text-sm lg:mt-6">
            <Link href={`/${other}${pathname.slice(3)}${qs ? `?${qs}` : ''}`} className="rounded-full border border-white/30 px-3 py-1 hover:bg-white/10">
              {other === 'ar' ? 'العربية' : 'Français'}
            </Link>
            {loggedIn && <button className="text-white/80 hover:text-white" onClick={() => { token.clear(); router.replace(`/${locale}`); }}>{t.logout}</button>}
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-3">{items}</nav>
      </aside>
      <main className="min-w-0 p-4 sm:p-6 lg:p-8">
        <h1 className="mb-5 text-2xl font-bold text-brand-950">{title}</h1>
        {ready ? children : null}
      </main>
    </div>
  );
}
