'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import { COMPANY_FIELDS, COMPANY_STATUSES, companyText, type CompanyField, type CompanyStatus } from '@kheddar/shared';
import { api } from '../../../../lib/api';
import { getCompaniesDict } from '../../../../lib/companies-i18n';
import { AdminSpace } from '../../../../components/admin';
import { Button, Card, ErrorText, Field, StatusBadge } from '../../../../components/ui';

type Company = Record<CompanyField, string | null> & {
  id: string; status: CompanyStatus; reviewNote: string | null; reviewedAt: string | null; createdAt: string; updatedAt: string;
  user: { phone: string; _count: { orders: number } }; iceKeyOk: boolean; sameIceCount: number;
};
type Page = { items: Company[]; total: number; page: number; pageSize: number; counts: Partial<Record<CompanyStatus, number>> };

const day = (iso: string, locale: string) => new Date(iso).toLocaleDateString(locale === 'ar' ? 'ar-MA' : 'fr-MA', { dateStyle: 'medium' });

function Detail({ company, locale, onChange }: { company: Company; locale: string; onChange: (c: Company) => void }) {
  const t = getCompaniesDict(locale);
  const c = companyText(locale);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function review(status: 'VERIFIED' | 'NEEDS_CORRECTION') {
    setBusy(true);
    setError(null);
    try {
      onChange(await api<Company>(`/admin/companies/${company.id}/review`, { body: { status, updatedAt: company.updatedAt, ...(status === 'NEEDS_CORRECTION' && { note }) } }));
      setNote('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const facts: [string, React.ReactNode][] = [
    ...COMPANY_FIELDS.filter(({ key }) => key !== 'legalName').map(({ key }): [string, React.ReactNode] => [c[key], <bdi key={key}>{company[key] || '—'}</bdi>]),
    [t.phone, <a key="tel" className="text-brand-700 underline" dir="ltr" href={`tel:${company.user.phone}`}>{company.user.phone}</a>],
    [t.orders, company.user._count.orders],
    [t.createdAt, day(company.createdAt, locale)],
    ...(company.reviewedAt ? [[t.reviewedAt, day(company.reviewedAt, locale)] as [string, React.ReactNode]] : []),
  ];

  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold text-brand-950">{company.legalName}</h2>
        <StatusBadge status={company.status} label={c[company.status]} />
      </div>
      {company.reviewNote && <p className="rounded-xl bg-orange-50 p-3 text-sm"><strong>{t.currentNote}</strong> {company.reviewNote}</p>}
      {(!company.iceKeyOk || company.sameIceCount > 0) && (
        <div className="space-y-1 rounded-xl bg-amber-50 p-3 text-sm text-brand-950">
          {!company.iceKeyOk && <p>{t.iceWrong}</p>}
          {company.sameIceCount > 0 && <p>{t.iceShared} {company.sameIceCount}</p>}
        </div>
      )}
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {facts.map(([k, v]) => <div key={k}><dt className="text-slate-500">{k}</dt><dd className="break-words">{v}</dd></div>)}
      </dl>
      <a className="inline-block text-sm text-brand-700 underline" href="https://www.ice.gov.ma/" target="_blank" rel="noopener noreferrer">{t.lookup}</a>
      <ErrorText error={error} />
      {company.status !== 'VERIFIED' && <div><Button disabled={busy} onClick={() => review('VERIFIED')}>{t.verify}</Button></div>}
      <form className="space-y-3 border-t border-slate-200 pt-5" onSubmit={(e) => { e.preventDefault(); review('NEEDS_CORRECTION'); }}>
        <div>
          <Field label={t.note} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          <p className="mt-1 text-sm text-slate-500">{t.noteHelp}</p>
        </div>
        <Button variant="secondary" disabled={busy || !note.trim()}>{t.correct}</Button>
      </form>
    </Card>
  );
}

function Companies({ locale }: { locale: string }) {
  const t = getCompaniesDict(locale);
  const c = companyText(locale);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page | null>(null);
  const [selected, setSelected] = useState<Company | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  useEffect(() => { const i = setTimeout(() => { setQuery(q.trim()); setPage(1); }, 300); return () => clearTimeout(i); }, [q]);

  const load = useCallback(async () => {
    const run = ++latest.current;
    const qs = new URLSearchParams({ page: String(page), ...(query && { q: query }), ...(status && { status }) });
    try {
      const r = await api<Page>(`/admin/companies?${qs}`);
      if (run !== latest.current) return; // une recherche plus récente est partie entre-temps
      setData(r);
      setError(null);
    } catch (e) {
      if (run === latest.current) setError((e as Error).message);
    }
  }, [page, query, status]);
  useEffect(() => { load(); }, [load]);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      {/* Sur téléphone et tablette, le détail remplace la liste. */}
      <div className={`space-y-3 ${selected ? 'hidden xl:block' : ''}`}>
        <Field label={t.search} type="search" placeholder={t.searchHint} value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label={t.status} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">{t.all}</option>
          {COMPANY_STATUSES.map((s) => <option key={s} value={s}>{c[s]} ({data?.counts[s] ?? 0})</option>)}
        </select>
        <ErrorText error={error} />
        {!data && !error && <p className="text-sm text-slate-500">{t.loading}</p>}
        {data && <p className="text-sm text-slate-500">{data.total} {t.results}</p>}
        {data && !data.items.length && <p className="text-sm">{t.none}</p>}
        {data?.items.map((x) => (
          <button key={x.id} onClick={() => { setSelected(x); window.scrollTo({ top: 0 }); }}
            className={`w-full rounded-xl border bg-white p-3 text-start text-sm shadow-sm ${selected?.id === x.id ? 'border-brand-600 ring-2 ring-brand-600/20' : 'border-slate-200/80 hover:border-brand-600/50'}`}>
            <div className="flex items-start justify-between gap-3">
              <span className="min-w-0 break-words font-medium">{x.legalName}</span>
              <span className="shrink-0"><StatusBadge status={x.status} label={c[x.status]} /></span>
            </div>
            <div className="mt-1 text-slate-500">{x.city} · <span dir="ltr">ICE {x.ice}</span></div>
          </button>
        ))}
        {pages > 1 && (
          <div className="flex items-center justify-between gap-3 text-sm">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t.prev}</Button>
            <span dir="ltr">{page} / {pages}</span>
            <Button variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t.next}</Button>
          </div>
        )}
      </div>
      {selected ? (
        <div className="space-y-3">
          <Button variant="secondary" className="xl:hidden" onClick={() => setSelected(null)}>{t.back}</Button>
          <Detail key={selected.id} company={selected} locale={locale} onChange={(x) => { setSelected(x); load(); }} />
        </div>
      ) : <p className="hidden text-sm text-slate-500 xl:block xl:pt-8">{t.pickOne}</p>}
    </div>
  );
}

export default function CompaniesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  return (
    <AdminSpace locale={locale} active="companies" title={getCompaniesDict(locale).title}>
      <Companies locale={locale} />
    </AdminSpace>
  );
}
