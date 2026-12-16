'use client';

import { Suspense, use, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, session, token } from '../../../lib/api';
import { getShop } from '../../../lib/shop-i18n';
import { getDict } from '../../dictionaries';
import { Shell } from '../../../components/shell';
import { Button, Card, ErrorText, Field } from '../../../components/ui';

function LoginForm({ locale }: { locale: string }) {
  const t = getDict(locale);
  const router = useRouter();
  const next = useSearchParams().get('next');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <Card className="mx-auto mt-4 max-w-sm">
      {!sent ? (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await api<{ devCode?: string }>('/auth/otp/request', { body: { phone } }); if (r.devCode) { setDevCode(r.devCode); setCode(r.devCode); } setSent(true); }); }}>
          <Field label={t.phone} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="06 12 34 56 78" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          <Button variant="accent" disabled={busy} className="w-full">{t.sendCode}</Button>
        </form>
      ) : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(async () => {
          const r = await api<{ accessToken: string }>('/auth/otp/verify', { body: { phone, code } });
          token.set(r.accessToken);
          if (next?.startsWith('/') && !next.startsWith('//')) return router.replace(next);
          // Sans destination : l'espace correspondant au rôle.
          const roles = session()?.roles ?? [];
          router.replace(`/${locale}${roles.includes('HUB') ? '/local' : roles.includes('COURIER') ? '/livreur' : roles.includes('MERCHANT') ? '/marchand' : roles.includes('ADMIN') ? '/admin' : ''}`);
        }); }}>
          {devCode && <p className="rounded-lg bg-amber-50 p-3 text-sm">Version de test : code {devCode} (pas de SMS envoyé)</p>}
          <Field label={t.code} inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required />
          <Button disabled={busy || code.length !== 6} className="w-full">{t.verify}</Button>
        </form>
      )}
      <div className="mt-3"><ErrorText error={error} /></div>
      <DemoAccounts locale={locale} onPick={(p) => { setPhone(p); setSent(false); }} />
    </Card>
  );
}

/** Version de test uniquement (adresses vercel.app / localhost) : comptes de démonstration créés par le seed. */
function DemoAccounts({ locale, onPick }: { locale: string; onPick: (phone: string) => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => setShow(/vercel\.app$|localhost$|127\.0\.0\.1$/.test(window.location.hostname)), []);
  if (!show) return null;
  const accounts = [['0600000001', 'Commerçant · Marché Frais Témara'], ['0600000004', 'Commerçant · Boucherie Al Baraka'], ['0600000005', 'Commerçant · Épicerie Fine Salé'], ['0600000002', 'Local de Témara'], ['0600000003', 'Livreur KHEddAR (Youssef)'], ['0600000006', 'Livreur KHEddAR (Hamza)']];
  return (
    <details className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">
      <summary className="cursor-pointer font-semibold text-brand-900">{getShop(locale).testAccounts}</summary>
      <ul className="mt-2 space-y-1">{accounts.map(([p, l]) => <li key={p}><button type="button" className="text-start hover:underline" onClick={() => onPick(p)}><span dir="ltr" className="font-mono">{p}</span> — {l}</button></li>)}</ul>
      <p className="mt-2 text-xs text-slate-500">Client : n’importe quel numéro.</p>
    </details>
  );
}

export default function LoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  return (
    <Suspense>
      <Shell locale={locale} title={getDict(locale).login} requireAuth={false}>
        <LoginForm locale={locale} />
      </Shell>
    </Suspense>
  );
}
