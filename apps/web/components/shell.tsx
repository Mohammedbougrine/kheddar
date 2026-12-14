'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { session, token } from '../lib/api';
import { getDict } from '../app/dictionaries';

/** En-tête commun ; redirige vers la connexion si une session est exigée. */
export function Shell({ locale, title, requireAuth = true, children }: { locale: string; title: string; requireAuth?: boolean; children: ReactNode }) {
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

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href={`/${locale}`} className="text-xl font-bold">KHEddAR</Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href={`/${other}${pathname.slice(3)}${qs ? `?${qs}` : ''}`} className="underline">
            {other === 'ar' ? 'العربية' : 'Français'}
          </Link>
          {loggedIn && (
            <button className="underline" onClick={() => { token.clear(); router.replace(`/${locale}`); }}>{t.logout}</button>
          )}
        </nav>
      </header>
      <h1 className="mb-4 text-2xl font-semibold">{title}</h1>
      {ready ? children : null}
    </div>
  );
}
