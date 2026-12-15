'use client';

import { Suspense, use, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, token } from '../../../lib/api';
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
          router.replace(next?.startsWith('/') && !next.startsWith('//') ? next : `/${locale}/partner`);
        }); }}>
          {devCode && <p className="rounded-lg bg-amber-50 p-3 text-sm">Version de test : code {devCode} (pas de SMS envoyé)</p>}
          <Field label={t.code} inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required />
          <Button disabled={busy || code.length !== 6} className="w-full">{t.verify}</Button>
        </form>
      )}
      <div className="mt-3"><ErrorText error={error} /></div>
    </Card>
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
