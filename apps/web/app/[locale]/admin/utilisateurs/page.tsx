'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import { ZONE_LABELS, type Role } from '@kheddar/shared';
import { api, session } from '../../../../lib/api';
import { getUsersDict, type UsersDict } from '../../../../lib/users-i18n';
import { getDict } from '../../../dictionaries';
import { AdminSpace } from '../../../../components/admin';
import { Button, Card, ErrorText, Field } from '../../../../components/ui';

type Row = {
  id: string; phone: string; fullName: string | null; roles: Role[]; suspendedAt: string | null; createdAt: string;
  merchantMemberships: { merchant: { id: string; displayNameFr: string; displayNameAr: string | null; active: boolean } }[];
};
type UserEvent = { id: string; action: string; role: Role | null; note: string | null; createdAt: string; actor: { phone: string; fullName: string | null } };
type Detail = Row & {
  suspendedReason: string | null; totpEnabledAt: string | null; events: UserEvent[]; _count: { orders: number };
  company: { legalName: string; ice: string } | null;
  courier: { zone: string; vehicle: string | null; _count: { deliveries: number } } | null;
};
type Page = { items: Row[]; total: number; page: number; pageSize: number };

const ROLES: Role[] = ['CUSTOMER', 'MERCHANT', 'COURIER', 'HUB', 'ADMIN'];
const MANAGED = ['MERCHANT', 'COURIER', 'HUB', 'ADMIN'] as const;
const SELECT = 'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm';

const when = (iso: string, locale: string, time = false) =>
  new Date(iso).toLocaleString(locale === 'ar' ? 'ar-MA' : 'fr-MA', time ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' });

/** Rôles à afficher : « Client » seulement quand le compte n'a rien d'autre. */
const shownRoles = (roles: Role[]) => { const other = roles.filter((r) => r !== 'CUSTOMER'); return other.length ? other : roles; };

function RoleTags({ roles, t }: { roles: Role[]; t: UsersDict }) {
  return <>{shownRoles(roles).map((r) => <span key={r} className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-900">{t[`r.${r}`]}</span>)}</>;
}
function SuspendedTag({ t }: { t: UsersDict }) {
  return <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800">{t.suspended}</span>;
}

function UserDetail({ user, t, locale, onChange }: { user: Detail; t: UsersDict; locale: string; onChange: (u: Detail) => void }) {
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState<(typeof MANAGED)[number] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMe = session()?.sub === user.id;
  const deliveries = user.courier?._count.deliveries ?? 0;
  const L = locale === 'ar' ? 'ar' : 'fr';

  async function act(path: string, body: unknown = {}) {
    setBusy(true);
    setError(null);
    try {
      onChange(await api<Detail>(`/admin/users/${user.id}/${path}`, { body }));
      setReason('');
      setPending(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const facts: [string, React.ReactNode][] = [
    [t.createdAt, when(user.createdAt, locale)],
    [t.orders, user._count.orders],
    ...user.merchantMemberships.map(({ merchant: m }): [string, React.ReactNode] => [t.shop, `${(L === 'ar' && m.displayNameAr) || m.displayNameFr}${m.active ? '' : ` (${t.shopInactive})`}`]),
    ...(user.company ? [[t.company, `${user.company.legalName} (ICE ${user.company.ice})`]] as [string, React.ReactNode][] : []),
    ...(user.courier ? [[t.zone, ZONE_LABELS[user.courier.zone as keyof typeof ZONE_LABELS]?.[L]], [t.vehicle, user.courier.vehicle || '—']] as [string, React.ReactNode][] : []),
    ...(user.roles.includes('ADMIN') ? [[t.mfa, user.totpEnabledAt ? t.mfaOn : t.mfaOff]] as [string, React.ReactNode][] : []),
  ];

  return (
    <Card className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-brand-950">{user.fullName ?? t.noName}</h2>
          {user.suspendedAt && <SuspendedTag t={t} />}
        </div>
        <a className="text-sm text-brand-700 underline" dir="ltr" href={`tel:${user.phone}`}>{user.phone}</a>
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {facts.map(([k, v], i) => <div key={i}><dt className="text-slate-500">{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {isMe && <p className="rounded-xl bg-amber-50 p-3 text-sm text-brand-950">{t.you}</p>}
      <ErrorText error={error} />

      <section>
        <h3 className="mb-2 font-semibold text-brand-950">{t.roles}</h3>
        <ul className="divide-y divide-slate-200">
          {MANAGED.map((r) => {
            const has = user.roles.includes(r);
            const approved = r === 'MERCHANT' ? user.merchantMemberships.length > 0 : r === 'COURIER' ? !!user.courier : true;
            return (
              <li key={r} className="py-3">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0 text-sm">
                    <div className={has ? 'font-semibold text-brand-900' : 'text-slate-700'}>{has && '✓ '}{t[`r.${r}`]}</div>
                    <div className="text-slate-500">{t[`d.${r}`]}</div>
                  </div>
                  {!has && !approved ? <span className="max-w-36 shrink-0 text-end text-xs text-slate-500">{t.viaApplication}</span>
                    : !(isMe && r === 'ADMIN') && pending !== r && <Button variant="secondary" className="shrink-0" disabled={busy} aria-label={`${has ? t.revoke : t.grant} : ${t[`r.${r}`]}`} onClick={() => setPending(r)}>{has ? t.revoke : t.grant}</Button>}
                </div>
                {pending === r && (
                  <div className="mt-3 space-y-3 rounded-xl bg-slate-50 p-3 text-sm">
                    <p>{has ? t.confirmRevoke : t.confirmGrant}</p>
                    {has && r === 'COURIER' && deliveries > 0 && <p className="text-red-700">{t.deliveriesWarning} {deliveries}</p>}
                    <div className="flex gap-2">
                      <Button variant={has ? 'danger' : 'primary'} disabled={busy} onClick={() => act('roles', { role: r, granted: !has })}>{t.confirm}</Button>
                      <Button variant="secondary" disabled={busy} onClick={() => setPending(null)}>{t.cancel}</Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {!isMe && (
        <section className="space-y-3">
          <h3 className="font-semibold text-brand-950">{t.access}</h3>
          {user.suspendedAt ? (
            <>
              <p className="text-sm">{t.suspendedSince} {when(user.suspendedAt, locale, true)}{user.suspendedReason && ` : ${user.suspendedReason}`}</p>
              <Button disabled={busy} onClick={() => act('reactivate')}>{t.reactivate}</Button>
            </>
          ) : (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act('suspend', { reason }); }}>
              <p className="text-sm text-slate-600">{t.suspendHelp} {user.roles.includes('MERCHANT') && t.suspendMerchant} {user.courier && t.suspendCourier}</p>
              {deliveries > 0 && <p className="text-sm text-red-700">{t.deliveriesWarning} {deliveries}</p>}
              <Field label={t.reason} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
              <Button variant="danger" disabled={busy || !reason.trim()}>{t.suspend}</Button>
            </form>
          )}
        </section>
      )}

      <section>
        <h3 className="mb-2 font-semibold text-brand-950">{t.history}</h3>
        {!user.events.length && <p className="text-sm text-slate-500">{t.noHistory}</p>}
        <ol className="space-y-2 text-sm">
          {user.events.map((e) => (
            <li key={e.id}>
              <div>{t[`a.${e.action}` as keyof UsersDict]}{e.role && ` : ${t[`r.${e.role}`]}`}{e.note && ` : ${e.note}`}</div>
              <div className="text-slate-500">{when(e.createdAt, locale, true)} {t.by} {e.actor.fullName ?? <span dir="ltr">{e.actor.phone}</span>}</div>
            </li>
          ))}
        </ol>
      </section>
    </Card>
  );
}

function Users({ locale }: { locale: string }) {
  const t = getUsersDict(locale);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page | null>(null);
  const [selected, setSelected] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  useEffect(() => { const i = setTimeout(() => { setQuery(q.trim()); setPage(1); }, 300); return () => clearTimeout(i); }, [q]);

  const load = useCallback(async () => {
    const run = ++latest.current;
    const qs = new URLSearchParams({ page: String(page), ...(query && { q: query }), ...(role && { role }), ...(status && { status }) });
    try {
      const r = await api<Page>(`/admin/users?${qs}`);
      if (run !== latest.current) return; // une recherche plus récente est partie entre-temps
      setData(r);
      setError(null);
    } catch (e) {
      if (run === latest.current) setError((e as Error).message);
    }
  }, [page, query, role, status]);
  useEffect(() => { load(); }, [load]);

  async function open(id: string) {
    setError(null);
    try { setSelected(await api<Detail>(`/admin/users/${id}`)); window.scrollTo({ top: 0 }); } catch (e) { setError((e as Error).message); }
  }
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      {/* Sur téléphone et tablette, le détail remplace la liste. */}
      <div className={`space-y-3 ${selected ? 'hidden xl:block' : ''}`}>
        <Field label={t.search} type="search" placeholder={t.searchHint} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <select aria-label={t.role} className={SELECT} value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="">{t.allRoles}</option>
            {ROLES.map((r) => <option key={r} value={r}>{t[`r.${r}`]}</option>)}
          </select>
          <select aria-label={t.status} className={SELECT} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">{t.allStatuses}</option>
            <option value="active">{t.onlyActive}</option>
            <option value="suspended">{t.onlySuspended}</option>
          </select>
        </div>
        <ErrorText error={error} />
        {!data && !error && <p className="text-sm text-slate-500">{t.loading}</p>}
        {data && <p className="text-sm text-slate-500">{data.total} {t.results}</p>}
        {data && !data.items.length && <p className="text-sm">{t.none}</p>}
        {data?.items.map((u) => (
          <button key={u.id} onClick={() => open(u.id)}
            className={`w-full rounded-xl border bg-white p-3 text-start text-sm shadow-sm ${selected?.id === u.id ? 'border-brand-600 ring-2 ring-brand-600/20' : 'border-slate-200/80 hover:border-brand-600/50'}`}>
            <div className="flex items-start justify-between gap-3">
              <span className={u.fullName ? 'font-medium' : 'text-slate-500'}>{u.fullName ?? t.noName}</span>
              <span className="flex shrink-0 flex-wrap justify-end gap-1">{u.suspendedAt && <SuspendedTag t={t} />}<RoleTags roles={u.roles} t={t} /></span>
            </div>
            <div className="mt-1 text-slate-500"><span dir="ltr">{u.phone}</span></div>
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
          <UserDetail key={selected.id} user={selected} t={t} locale={locale} onChange={(u) => { setSelected(u); load(); }} />
        </div>
      ) : <p className="hidden text-sm text-slate-500 xl:block xl:pt-8">{t.pickOne}</p>}
    </div>
  );
}

export default function UsersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  return (
    <AdminSpace locale={locale} active="users" title={getDict(locale).users}>
      <Users locale={locale} />
    </AdminSpace>
  );
}
