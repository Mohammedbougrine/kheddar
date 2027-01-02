'use client';

import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { api, ApiError, session, token } from '../lib/api';
import { getDict, type Dict } from '../app/dictionaries';
import { getPriceDict } from '../lib/price-i18n';
import { getBackupsDict } from '../lib/backups-i18n';
import { getProductsDict } from '../lib/products-i18n';
import { getCompaniesDict } from '../lib/companies-i18n';
import { Shell, type NavItem } from './shell';
import { IconBag, IconBike, IconBox, IconBuilding, IconChart, IconDashboard, IconDatabase, IconFolder, IconStore, IconTag, IconUser } from './icons';
import { Button, Card, ErrorText, Field } from './ui';

/** Porte 2FA : configuration la première fois, puis code à chaque session. */
function MfaGate({ t, onDone }: { t: Dict; onDone: () => void }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [setup, setSetup] = useState<{ secret: string; account?: string; otpauthUrl: string } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ totpEnabled: boolean }>('/auth/me').then((u) => setEnabled(u.totpEnabled)).catch((e) => setError(e.message));
  }, []);

  async function submit() {
    setError(null);
    try {
      const r = await api<{ accessToken: string }>(enabled ? '/auth/totp/verify' : '/auth/totp/enable', { body: { code } });
      token.set(r.accessToken);
      onDone();
    } catch (e) {
      const wrongCode = !enabled && e instanceof ApiError && e.body?.message === 'Code invalide';
      setError(wrongCode ? t.mfaWrongCode : (e as Error).message);
    }
  }

  if (enabled === null) return <ErrorText error={error} />;
  return (
    <Card className="max-w-md space-y-4">
      <h2 className="font-medium">{t.mfaTitle}</h2>
      {!enabled && !setup && <Button onClick={() => api('/auth/totp/setup', { method: 'POST' }).then(setSetup).catch((e) => setError(e.message))}>{t.mfaTitle}</Button>}
      {!enabled && setup && (
        <div className="space-y-3 text-sm">
          <p>{t.mfaSetup}</p>
          {/* Dessiné dans le navigateur : la clé ne doit jamais partir vers un service externe. */}
          <QRCodeSVG value={setup.otpauthUrl} size={208} level="M" marginSize={4} title={t.mfaQr} className="mx-auto block" />
          <a className="block text-brand-700 underline" href={setup.otpauthUrl}>{t.mfaOpenApp}</a>
          <div>
            <p>{t.mfaManual}</p>
            <p dir="ltr" className="select-all break-all font-mono">{setup.secret}</p>
          </div>
          {setup.account && <p>{t.mfaEntry} <strong dir="ltr" className="inline-block">{setup.account}</strong></p>}
        </div>
      )}
      {(enabled || setup) && (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field label={t.mfaCode} inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          <Button disabled={code.length !== 6}>{t.verify}</Button>
        </form>
      )}
      <ErrorText error={error} />
    </Card>
  );
}

export type AdminSection = 'applications' | 'users' | 'companies' | 'products' | 'prices' | 'backups';

function adminNav(locale: string, active: AdminSection): NavItem[] {
  const t = getDict(locale);
  return [
    { label: t.dashboard, icon: <IconDashboard />, soon: true },
    { label: t.applications, icon: <IconFolder />, href: `/${locale}/admin`, active: active === 'applications' },
    { label: t.users, icon: <IconUser />, href: `/${locale}/admin/utilisateurs`, active: active === 'users' },
    { label: getCompaniesDict(locale).title, icon: <IconBuilding />, href: `/${locale}/admin/entreprises`, active: active === 'companies' },
    { label: getProductsDict(locale).title, icon: <IconBox />, href: `/${locale}/admin/produits`, active: active === 'products' },
    { label: getPriceDict(locale).title, icon: <IconTag />, href: `/${locale}/admin/prix`, active: active === 'prices' },
    { label: t.merchants, icon: <IconStore />, soon: true },
    { label: t.couriers, icon: <IconBike />, soon: true },
    { label: t.orders, icon: <IconBag />, href: `/${locale}/local` },
    { label: t.billing, icon: <IconChart />, soon: true },
    { label: getBackupsDict(locale).title, icon: <IconDatabase />, href: `/${locale}/admin/sauvegardes`, active: active === 'backups' },
  ];
}

/** Contenu réservé à un administrateur dont la session est validée par TOTP. */
function AdminGate({ locale, children }: { locale: string; children: ReactNode }) {
  const t = getDict(locale);
  const [state, setState] = useState<{ admin: boolean; mfa: boolean } | null>(null);
  useEffect(() => {
    const s = session();
    setState({ admin: !!s?.roles.includes('ADMIN'), mfa: !!s?.mfa });
  }, []);
  if (!state) return null;
  if (!state.admin) return <p>{t.notAdmin}</p>;
  if (!state.mfa) return <MfaGate t={t} onDone={() => setState({ admin: true, mfa: true })} />;
  return children;
}

/** Gabarit de toutes les pages du back-office : menu, contrôle du rôle et double authentification. */
export function AdminSpace({ locale, active, title, children }: { locale: string; active: AdminSection; title: string; children: ReactNode }) {
  return (
    <Suspense>
      <Shell locale={locale} title={title} nav={adminNav(locale, active)}>
        <AdminGate locale={locale}>{children}</AdminGate>
      </Shell>
    </Suspense>
  );
}
