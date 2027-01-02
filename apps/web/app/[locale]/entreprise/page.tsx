'use client';

import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { COMPANY_FIELDS, companyText, iceKeyOk, isIce, normalizeIce, type CompanyField, type CompanyStatus } from '@kheddar/shared';
import { api, ApiError, session, token } from '../../../lib/api';
import { StoreLayout } from '../../../components/store';
import { Button, Card, ErrorText, Field, StatusBadge } from '../../../components/ui';

type Company = Record<CompanyField, string | null> & { status: CompanyStatus; reviewNote: string | null };
type Form = Record<CompanyField, string>;

const LTR: CompanyField[] = ['ice', 'tradeRegister', 'taxId', 'email'];
const AUTOCOMPLETE: Partial<Record<CompanyField, string>> = { legalName: 'organization', headOffice: 'street-address', city: 'address-level2', contactName: 'name', email: 'email' };
const toForm = (c: Company | null) => Object.fromEntries(COMPANY_FIELDS.map(({ key }) => [key, c?.[key] ?? ''])) as Form;

function CompanyForm({ locale, company, onSaved, onCancel }: { locale: string; company: Company | null; onSaved: (c: Company) => void; onCancel?: () => void }) {
  const t = companyText(locale);
  const [form, setForm] = useState<Form>(() => toForm(company));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ice = normalizeIce(form.ice);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isIce(ice)) { setError(t.iceLength); return; }
    setBusy(true);
    setError(null);
    try {
      onSaved((await api<{ company: Company }>('/companies/mine', { method: 'PUT', body: form })).company);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid items-start gap-4 sm:grid-cols-2">
        {COMPANY_FIELDS.map(({ key, required, max }) => (
          <div key={key} className={key === 'legalName' || key === 'headOffice' ? 'sm:col-span-2' : ''}>
            <Field label={`${t[key]}${required ? ' *' : ''}`} value={form[key]} required={required} maxLength={max}
              type={key === 'email' ? 'email' : 'text'} inputMode={key === 'ice' ? 'numeric' : undefined} autoComplete={AUTOCOMPLETE[key] ?? 'off'}
              dir={LTR.includes(key) ? 'ltr' : form[key] ? 'auto' : undefined} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            {key === 'ice' && isIce(ice) && !iceKeyOk(ice) && <p role="status" className="mt-1 text-sm text-amber-800">{t.iceKey}</p>}
          </div>
        ))}
      </div>
      <p className="text-sm text-slate-500">{t.required}</p>
      {company && <p className="text-sm text-slate-600">{t.editWarning}</p>}
      <ErrorText error={error} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy}>{company ? t.save : t.submit}</Button>
        {onCancel && <Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>{t.cancel}</Button>}
      </div>
    </form>
  );
}

function Summary({ locale, company, onEdit }: { locale: string; company: Company; onEdit: () => void }) {
  const t = companyText(locale);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold text-brand-950">{company.legalName}</h2>
        <StatusBadge status={company.status} label={t[company.status]} />
      </div>
      {company.status === 'NEEDS_CORRECTION'
        ? <p className="rounded-xl bg-orange-50 p-3 text-sm"><strong>{t.correctionHelp}</strong> <bdi>{company.reviewNote}</bdi></p>
        : <p className="text-sm text-slate-600">{company.status === 'VERIFIED' ? t.verifiedHelp : t.pendingHelp}</p>}
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {COMPANY_FIELDS.filter(({ key }) => key !== 'legalName' && company[key]).map(({ key }) => (
          <div key={key}><dt className="text-slate-500">{t[key]}</dt><dd className="break-words"><bdi>{company[key]}</bdi></dd></div>
        ))}
      </dl>
      <Button variant={company.status === 'NEEDS_CORRECTION' ? 'primary' : 'secondary'} onClick={onEdit}>{t.edit}</Button>
    </div>
  );
}

/** Inscription d'une entreprise cliente, puis suivi de sa vérification. */
export default function CompanyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const t = companyText(locale);
  const [state, setState] = useState<'loading' | 'anonymous' | 'ready'>('loading');
  const [company, setCompany] = useState<Company | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session()) { setState('anonymous'); return; }
    api<{ company: Company | null }>('/companies/mine')
      .then((r) => { setCompany(r.company); setState('ready'); })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) { token.clear(); setState('anonymous'); } else setError(e.message);
      });
  }, []);

  return (
    <StoreLayout locale={locale}>
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-6">
        <h1 className="text-2xl font-extrabold text-brand-950">{t.title}</h1>
        {state !== 'loading' && !company && <div className="space-y-2 text-slate-700"><p>{t.intro}</p><p>{t.introSteps}</p></div>}
        <ErrorText error={error} />
        {state === 'anonymous' && (
          <Link href={`/${locale}/login?next=/${locale}/entreprise`} className="inline-block rounded-xl bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-800">{t.start}</Link>
        )}
        {state === 'ready' && (
          <Card>
            {company && !editing
              ? <Summary locale={locale} company={company} onEdit={() => setEditing(true)} />
              : <CompanyForm locale={locale} company={company} onSaved={(c) => { setCompany(c); setEditing(false); window.scrollTo({ top: 0 }); }} onCancel={company ? () => setEditing(false) : undefined} />}
          </Card>
        )}
      </div>
    </StoreLayout>
  );
}
