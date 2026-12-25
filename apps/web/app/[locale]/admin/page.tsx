'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { PARTNER_TRANSITIONS, PartnerApplicationStatus } from '@kheddar/shared';
import { api } from '../../../lib/api';
import { DOC_LABELS, FIELDS, ZONE_LABELS, lang, type Kind } from '../../../lib/forms';
import { getDict, type Dict } from '../../dictionaries';
import { AdminSpace } from '../../../components/admin';
import { Button, Card, ErrorText, StatusBadge } from '../../../components/ui';

type Doc = { id: string; type: string; sizeBytes: number };
type Event = { id: string; fromStatus: string | null; toStatus: string; note?: string | null; createdAt: string };
type App = {
  id: string; kind: Kind; status: PartnerApplicationStatus; payload: Record<string, string>; createdAt: string;
  reviewerNote?: string | null; applicant?: { phone: string; fullName?: string | null }; documents?: Doc[]; events?: Event[];
};

/** Actions back-office possibles depuis chaque statut (les autres appartiennent au demandeur). */
const ADMIN_ACTIONS: PartnerApplicationStatus[] = ['UNDER_REVIEW', 'APPROVED', 'NEEDS_CORRECTION', 'REJECTED', 'SUSPENDED', 'CLOSED'];
const NOTE_REQUIRED = ['NEEDS_CORRECTION', 'REJECTED', 'SUSPENDED'];

function Detail({ app, t, locale, onChange }: { app: App; t: Dict; locale: string; onChange: () => void }) {
  const l = lang(locale);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const actions = ADMIN_ACTIONS.filter((to) => PARTNER_TRANSITIONS[app.status].includes(to));

  async function act(to: string) {
    setBusy(true);
    setError(null);
    try {
      await api(`/partner-applications/${app.id}/transition`, { body: { to, note: note.trim() || undefined } });
      setNote('');
      onChange();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function openDoc(id: string) {
    try {
      const r = await api<{ url: string }>(`/partner-applications/${app.id}/documents/${id}/download-url`);
      window.open(r.url, '_blank', 'noopener');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{t[`k.${app.kind}` as keyof Dict]}</span>
        <StatusBadge status={app.status} label={t[`st.${app.status}` as keyof Dict]} />
        <span className="text-sm text-slate-500" dir="ltr">{app.applicant?.phone}</span>
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {[...FIELDS[app.kind].map((f) => f.key), 'zone'].map((k) => (
          <div key={k}>
            <dt className="text-slate-500">{t[`f.${k}` as keyof Dict]}</dt>
            <dd>{k === 'zone' ? ZONE_LABELS[app.payload.zone]?.[l] ?? '—' : app.payload[k] || '—'}</dd>
          </div>
        ))}
      </dl>
      <section>
        <h3 className="mb-2 font-medium">{t.documents}</h3>
        <ul className="space-y-1 text-sm">
          {(app.documents ?? []).map((d) => (
            <li key={d.id}><button className="text-brand-700 underline" onClick={() => openDoc(d.id)}>{DOC_LABELS[d.type]?.[l] ?? d.type}</button></li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="mb-2 font-medium">{t.history}</h3>
        <ol className="space-y-1 text-sm">
          {(app.events ?? []).map((e) => (
            <li key={e.id}>
              <span className="text-slate-500" dir="ltr">{new Date(e.createdAt).toLocaleString(locale === 'ar' ? 'ar-MA' : 'fr-MA')}</span>{' '}
              {t[`st.${e.toStatus}` as keyof Dict]}{e.note ? ` : ${e.note}` : ''}
            </li>
          ))}
        </ol>
      </section>
      {actions.length > 0 && (
        <section className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block text-slate-700">{t.note}</span>
            <textarea className="w-full rounded-lg border border-slate-300 p-2" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            {actions.map((to) => (
              <Button key={to} disabled={busy || (NOTE_REQUIRED.includes(to) && !note.trim())}
                variant={to === 'APPROVED' || to === 'UNDER_REVIEW' ? 'primary' : to === 'NEEDS_CORRECTION' ? 'secondary' : 'danger'}
                onClick={() => act(to)}>
                {t[`act.${to}` as keyof Dict]}
              </Button>
            ))}
          </div>
        </section>
      )}
      <ErrorText error={error} />
    </Card>
  );
}

function BackOffice({ locale }: { locale: string }) {
  const t = getDict(locale);
  const [filter, setFilter] = useState<string>('SUBMITTED');
  const [apps, setApps] = useState<App[]>([]);
  const [selected, setSelected] = useState<App | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});

  const load = useCallback(async (selectId?: string) => {
    try {
      const all = await api<App[]>('/partner-applications');
      setCounts(all.reduce<Record<string, number>>((acc, a) => ({ ...acc, [a.status]: (acc[a.status] ?? 0) + 1 }), {}));
      setApps(filter ? all.filter((a) => a.status === filter) : all);
      if (selectId) setSelected(await api<App>(`/partner-applications/${selectId}`));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-6">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {(['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_CORRECTION', 'APPROVED'] as const).map((st) => (
        <button key={st} onClick={() => { setFilter(st); setSelected(null); }}
          className={`rounded-2xl border bg-white p-4 text-start shadow-sm ${filter === st ? 'border-brand-600 ring-2 ring-brand-600/20' : 'border-slate-200/80'}`}>
          <div className="text-3xl font-extrabold text-brand-900">{counts[st] ?? 0}</div>
          <div className="mt-1 text-sm text-slate-600">{t[`kpi.${st}` as keyof Dict]}</div>
        </button>
      ))}
    </div>
    <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
      <aside className="space-y-3">
        <select className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3" value={filter} onChange={(e) => { setFilter(e.target.value); setSelected(null); }}>
          <option value="">{t.all}</option>
          {Object.values(PartnerApplicationStatus).map((s) => <option key={s} value={s}>{t[`st.${s}` as keyof Dict]}</option>)}
        </select>
        {apps.map((a) => (
          <button key={a.id} onClick={() => load(a.id)}
            className={`w-full rounded-xl border bg-white p-3 text-start text-sm shadow-sm ${selected?.id === a.id ? 'border-brand-600 ring-2 ring-brand-600/20' : 'border-slate-200/80'}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{a.payload.displayNameFr || a.payload.fullName || t[`k.${a.kind}` as keyof Dict]}</span>
              <StatusBadge status={a.status} label={t[`st.${a.status}` as keyof Dict]} />
            </div>
            <div className="mt-1 text-slate-500" dir="ltr">{a.applicant?.phone}</div>
          </button>
        ))}
        <ErrorText error={error} />
      </aside>
      {selected && <Detail key={`${selected.id}-${selected.status}`} app={selected} t={t} locale={locale} onChange={() => load(selected.id)} />}
    </div>
    </div>
  );
}

export default function AdminPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  return (
    <AdminSpace locale={locale} active="applications" title={getDict(locale).queue}>
      <BackOffice locale={locale} />
    </AdminSpace>
  );
}
