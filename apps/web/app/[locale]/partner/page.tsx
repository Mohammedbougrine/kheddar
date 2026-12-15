'use client';

import { Suspense, use, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ZONES } from '@kheddar/shared';
import { api, uploadDocument } from '../../../lib/api';
import { DOC_LABELS, DOC_TYPES, FIELDS, ZONE_LABELS, lang, type Kind } from '../../../lib/forms';
import { getDict, type Dict } from '../../dictionaries';
import { Shell } from '../../../components/shell';
import { IconBag, IconBike, IconChart, IconDashboard, IconFolder } from '../../../components/icons';
import { Button, Card, ErrorText, Field, StatusBadge } from '../../../components/ui';

type Doc = { id: string; type: string; contentType: string; sizeBytes: number };
type App = { id: string; kind: Kind; status: string; payload: Record<string, string>; reviewerNote?: string | null; documents?: Doc[] };

const EDITABLE = ['DRAFT', 'NEEDS_CORRECTION'];

function Editor({ app, locale, t, onChange }: { app: App; locale: string; t: Dict; onChange: () => void }) {
  const l = lang(locale);
  const [payload, setPayload] = useState<Record<string, string>>(app.payload ?? {});
  const [docType, setDocType] = useState(DOC_TYPES[app.kind][0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editable = EDITABLE.includes(app.status);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onChange();
    } catch (e: any) {
      const missing: string[] | undefined = e?.body?.missing;
      setError(missing ? `${t.missing} : ${missing.map((k) => t[`f.${k}` as keyof Dict] ?? k).join(', ')}` : e.message);
    } finally {
      setBusy(false);
    }
  }
  const save = () => api(`/partner-applications/${app.id}`, { method: 'PATCH', body: { payload } });

  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{t[`k.${app.kind}` as keyof Dict]}</span>
        <StatusBadge status={app.status} label={t[`st.${app.status}` as keyof Dict]} />
      </div>
      {app.reviewerNote && (
        <p className="rounded-xl border-s-4 border-accent-500 bg-accent-500/10 p-3 text-sm"><strong>{t.reviewerNote} :</strong> {app.reviewerNote}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS[app.kind].map((f) => (
          <Field key={f.key} label={`${t[`f.${f.key}` as keyof Dict]}${f.required ? ' *' : ''}`} value={payload[f.key] ?? ''} disabled={!editable}
            dir={f.key === 'displayNameAr' ? 'rtl' : undefined}
            onChange={(e) => setPayload({ ...payload, [f.key]: e.target.value })} />
        ))}
        <label className="block text-sm">
          <span className="mb-1 block text-slate-700">{t['f.zone']} *</span>
          <select className="min-h-11 w-full rounded-lg border border-slate-300 px-3" disabled={!editable} value={payload.zone ?? ''}
            onChange={(e) => setPayload({ ...payload, zone: e.target.value })}>
            <option value="">—</option>
            {ZONES.map((z) => <option key={z} value={z}>{ZONE_LABELS[z][l]}</option>)}
          </select>
        </label>
      </div>

      <section>
        <h3 className="mb-2 font-medium">{t.documents}</h3>
        <ul className="mb-3 space-y-1 text-sm">
          {(app.documents ?? []).map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-2 rounded bg-slate-50 px-3 py-2">
              <span>{DOC_LABELS[d.type]?.[l] ?? d.type} · {Math.ceil(d.sizeBytes / 1024)} Ko</span>
              {editable && <button className="text-red-700 underline" onClick={() => run(() => api(`/partner-applications/${app.id}/documents/${d.id}`, { method: 'DELETE' }))}>{t.remove}</button>}
            </li>
          ))}
        </ul>
        {editable && (
          <div className="flex flex-wrap items-center gap-2">
            <select className="min-h-11 rounded-lg border border-slate-300 px-3" value={docType} onChange={(e) => setDocType(e.target.value)}>
              {DOC_TYPES[app.kind].map((d) => <option key={d} value={d}>{DOC_LABELS[d][l]}</option>)}
            </select>
            <input type="file" accept="application/pdf,image/jpeg,image/png" disabled={busy} className="text-sm"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) run(async () => { await save(); await uploadDocument(app.id, docType, f); }); e.target.value = ''; }} />
          </div>
        )}
      </section>

      <ErrorText error={error} />
      {editable && (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => run(save)}>{t.save}</Button>
          <Button disabled={busy} onClick={() => run(async () => { await save(); await api(`/partner-applications/${app.id}/transition`, { body: { to: 'SUBMITTED' } }); })}>{t.submit}</Button>
          <Button variant="danger" disabled={busy} onClick={() => run(() => api(`/partner-applications/${app.id}/transition`, { body: { to: 'CLOSED' } }))}>{t.close}</Button>
        </div>
      )}
    </Card>
  );
}

function PartnerSpace({ locale }: { locale: string }) {
  const t = getDict(locale);
  const wanted = useSearchParams().get('kind') as Kind | null;
  const [apps, setApps] = useState<App[] | null>(null);
  const [selected, setSelected] = useState<App | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (selectId?: string) => {
    try {
      const list = await api<App[]>('/partner-applications/mine');
      setApps(list);
      const id = selectId ?? selected?.id ?? list.find((a) => !['CLOSED', 'REJECTED'].includes(a.status))?.id;
      setSelected(id ? await api<App>(`/partner-applications/${id}`) : null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [selected?.id]);

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const create = async (kind: Kind) => {
    try {
      const a = await api<App>('/partner-applications', { body: { kind, payload: {} } });
      await load(a.id);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const openKinds = new Set((apps ?? []).filter((a) => !['CLOSED', 'REJECTED'].includes(a.status)).map((a) => a.kind));
  const kinds: Kind[] = wanted ? [wanted] : ['MERCHANT', 'COURIER'];

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <aside className="space-y-3">
        <h2 className="font-medium">{t.myApplications}</h2>
        {apps?.length === 0 && <p className="text-sm text-slate-500">{t.noApplication}</p>}
        {apps?.map((a) => (
          <button key={a.id} onClick={() => load(a.id)}
            className={`flex w-full items-center justify-between rounded-xl border bg-white p-3 text-start shadow-sm ${selected?.id === a.id ? 'border-brand-600 ring-2 ring-brand-600/20' : 'border-slate-200/80'}`}>
            <span>{t[`k.${a.kind}` as keyof Dict]}</span>
            <StatusBadge status={a.status} label={t[`st.${a.status}` as keyof Dict]} />
          </button>
        ))}
        {apps && kinds.filter((k) => !openKinds.has(k)).map((k) => (
          <Button key={k} variant="secondary" className="w-full" onClick={() => create(k)}>
            {k === 'MERCHANT' ? t.newMerchant : t.newCourier}
          </Button>
        ))}
        <ErrorText error={error} />
      </aside>
      {selected && <Editor key={`${selected.id}-${selected.status}-${selected.documents?.length}`} app={selected} locale={locale} t={t} onChange={() => load(selected.id)} />}
    </div>
  );
}

export default function PartnerPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const t = getDict(locale);
  // Espace partenaire : tableau de bord, commandes, facturation et livreurs arrivent aux lots suivants.
  const nav = [
    { label: t.dashboard, icon: <IconDashboard />, soon: true },
    { label: t.myFile, icon: <IconFolder />, active: true, href: `/${locale}/partner` },
    { label: t.orders, icon: <IconBag />, soon: true },
    { label: t.billing, icon: <IconChart />, soon: true },
    { label: t.couriers, icon: <IconBike />, soon: true },
  ];
  return (
    <Suspense>
      <Shell locale={locale} title={t.myApplications} nav={nav}>
        <PartnerSpace locale={locale} />
      </Shell>
    </Suspense>
  );
}
