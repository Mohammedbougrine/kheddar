'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { api, session, token } from '../lib/api';
import { getDict } from '../app/dictionaries';
import { Logo } from './logo';

export type NavItem = { label: string; href?: string; active?: boolean; soon?: boolean; icon: ReactNode };

/**
 * Gabarit commun : bandeau vert KHEddAR, puis contenu. Avec `nav`, barre latérale verte
 * (espace commerçant / back-office) qui devient une barre d'onglets défilante sur téléphone.
 */
const DEMO_HINT: Record<string, string> = { HUB: '0600000002', COURIER: '0600000003', MERCHANT: '0600000001' };

/** Compte connecté sans le rôle requis : on le dit clairement et on propose de changer de compte. */
function WrongAccount({ locale, phone, roles }: { locale: string; phone?: string; roles: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const ar = locale === 'ar';
  const hint = roles.map((r) => DEMO_HINT[r]).find(Boolean);
  return (
    <div className="max-w-xl space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-brand-950">
      <p className="font-semibold">{ar ? 'هذا الحساب لا يملك صلاحية الدخول إلى هذا الفضاء.' : 'Ce compte n’a pas accès à cet espace.'}</p>
      <p className="text-sm">{ar ? 'الحساب المتصل' : 'Compte connecté'} : <b dir="ltr">{phone ?? '—'}</b></p>
      {hint && <p className="text-sm">{ar ? 'في نسخة التجربة، استعمل الرقم' : 'Dans la version de test, connectez-vous avec le'} <b dir="ltr">{hint}</b>.</p>}
      <button className="rounded-xl bg-brand-700 px-4 py-2 font-semibold text-white hover:bg-brand-800" onClick={() => { token.clear(); router.replace(`/${locale}/login?next=${encodeURIComponent(pathname)}`); }}>
        {ar ? 'تغيير الحساب' : 'Changer de compte'}
      </button>
    </div>
  );
}

export function Shell({ locale, title, requireAuth = true, roles, nav, children }: { locale: string; title: string; requireAuth?: boolean; roles?: string[]; nav?: NavItem[]; children: ReactNode }) {
  const t = getDict(locale);
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [ready, setReady] = useState(!requireAuth);
  const [loggedIn, setLoggedIn] = useState(false);
  const [me, setMe] = useState<{ phone: string; roles: string[] } | null>(null);
  const other = locale === 'ar' ? 'fr' : 'ar';
  const qs = search.toString();

  useEffect(() => {
    const s = session();
    setLoggedIn(!!s);
    setMe(s ? { phone: s.phone, roles: s.roles ?? [] } : null);
    if (requireAuth && !s) {
      router.replace(`/${locale}/login?next=${encodeURIComponent(pathname + (qs ? `?${qs}` : ''))}`);
    } else setReady(true);
  }, [requireAuth, locale, router, pathname, qs]);

  const allowed = !roles?.length || !me || roles.some((r) => me.roles.includes(r));
  // Le jeton garde les rôles du jour de la connexion : avant de refuser, on relit ceux donnés depuis par un administrateur.
  const [rolesChecked, setRolesChecked] = useState(false);
  useEffect(() => {
    if (!ready || allowed || rolesChecked) return;
    api<{ accessToken: string }>('/auth/refresh', { method: 'POST' })
      .then((r) => { token.set(r.accessToken); const s = session(); if (s) setMe({ phone: s.phone, roles: s.roles ?? [] }); })
      .catch(() => {})
      .finally(() => setRolesChecked(true));
  }, [ready, allowed, rolesChecked]);
  const body = !ready || (!allowed && !rolesChecked) ? null : allowed ? children : <WrongAccount locale={locale} phone={me?.phone} roles={roles ?? []} />;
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
          {body}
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
          {me && <div className="mt-3 hidden text-xs text-white/60 lg:block" dir="ltr">{me.phone}</div>}
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-3">{items}</nav>
      </aside>
      <main className="min-w-0 p-4 sm:p-6 lg:p-8">
        <h1 className="mb-5 text-2xl font-bold text-brand-950">{title}</h1>
        {body}
      </main>
    </div>
  );
}
