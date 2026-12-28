'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { api, ApiError, apiFile } from '../../../../lib/api';
import { decryptBackup, saveFile, WrongPassphrase } from '../../../../lib/backups';
import { getBackupsDict, type BackupsDict } from '../../../../lib/backups-i18n';
import { AdminSpace } from '../../../../components/admin';
import { Button, Card, ErrorText, Field } from '../../../../components/ui';

type Format = 'xlsx' | 'sql' | 'dump';
type BackupFile = { id: number; format: Format; name: string; size: number; expiresAt: string };
type Backup = { id: number; status: 'OK' | 'RUNNING' | 'FAILED'; manual: boolean; createdAt: string; files: BackupFile[] };
type BackupEvent = { id: string; action: 'STARTED' | 'DOWNLOADED'; file: string | null; createdAt: string; actor: { phone: string; fullName: string | null } };
type Data = { configured: boolean; items: Backup[]; events: BackupEvent[] };

const FORMATS: Format[] = ['xlsx', 'sql', 'dump'];
const TONES = { OK: 'bg-brand-100 text-brand-800', RUNNING: 'bg-amber-100 text-amber-800', FAILED: 'bg-red-100 text-red-800' };
const LINK = 'inline-block text-sm font-semibold text-brand-700 underline';
const POLL_MS = 5_000;
/** Sans nouvelle sauvegarde au bout de ce délai après un lancement, on arrête d'attendre. */
const GIVE_UP_MS = 3 * 60_000;

const when = (iso: string, locale: string, time = true) =>
  new Date(iso).toLocaleString(locale === 'ar' ? 'ar-MA' : 'fr-MA', time ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' });

function weight(bytes: number, locale: string) {
  const [value, unit] = bytes < 1e6 ? [Math.max(1, Math.round(bytes / 1e3)), 'kilobyte'] : [bytes / 1e6, 'megabyte'];
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-MA' : 'fr-MA', { style: 'unit', unit, maximumFractionDigits: 1 }).format(value);
}

function message(e: unknown, t: BackupsDict) {
  if (e instanceof WrongPassphrase) return t.wrong;
  const known = e instanceof ApiError && t[`e.${e.body?.code}` as keyof BackupsDict];
  return known || (e as Error).message;
}

function Setup({ t }: { t: BackupsDict }) {
  return (
    <Card className="max-w-2xl space-y-3 text-sm">
      <h2 className="text-base font-semibold text-brand-950">{t.setupTitle}</h2>
      <ol className="list-decimal space-y-2 ps-5"><li>{t.setup1}</li><li>{t.setup2}</li><li>{t.setup3}</li></ol>
      <a className={LINK} href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">{t.setupLink}</a>
    </Card>
  );
}

/** Saisie de la phrase secrète, puis téléchargement et déchiffrement dans le navigateur. */
function Download({ file, t, onClose, onDone }: { file: BackupFile; t: BackupsDict; onClose: () => void; onDone: () => void }) {
  const [passphrase, setPassphrase] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  // Gardé après une phrase refusée : un nouvel essai ne retélécharge pas le fichier.
  const [zip, setZip] = useState<Uint8Array | null>(null);

  async function run() {
    setState('busy');
    setError(null);
    try {
      const data = zip ?? (await apiFile(`/admin/backups/files/${file.id}`));
      setZip(data);
      if (!zip) onDone();
      saveFile(await decryptBackup(data, passphrase), file.name);
      setPassphrase('');
      setState('done');
    } catch (e) {
      setError(message(e, t));
      setState('idle');
    }
  }

  if (state === 'done') return <p role="status" className="mt-3 rounded-xl bg-brand-50 p-3 text-sm text-brand-950">{t.done} <span dir="ltr" className="inline-block break-all font-medium">{file.name}</span></p>;
  return (
    <form className="mt-3 space-y-3 rounded-xl bg-slate-50 p-4 text-sm" onSubmit={(e) => { e.preventDefault(); run(); }}>
      <p>{t[`h.${file.format}`]}</p>
      <Field label={t.passphrase} type="password" autoComplete="off" autoFocus dir="ltr" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} />
      <p className="text-slate-600">{t.passphraseHelp}</p>
      <p className="text-amber-900">{t.personal}</p>
      <ErrorText error={error} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={state === 'busy' || !passphrase}>{state === 'busy' ? t.working : `${t.download} (${t[`f.${file.format}`]})`}</Button>
        <Button type="button" variant="secondary" disabled={state === 'busy'} onClick={onClose}>{t.cancel}</Button>
      </div>
    </form>
  );
}

function Backups({ locale }: { locale: string }) {
  const t = getBackupsDict(locale);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Change à chaque réponse, même en erreur, pour que la surveillance continue. */
  const [checks, setChecks] = useState(0);
  const [starting, setStarting] = useState(false);
  /** Lancement en attente d'apparition dans la liste : GitHub met quelques secondes à le montrer. */
  const [waiting, setWaiting] = useState<{ since: number; lastId: number } | null>(null);
  const [slow, setSlow] = useState(false);
  const [open, setOpen] = useState<BackupFile | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<Data>('/admin/backups'));
      setError(null);
    } catch (e) {
      setError(message(e, t));
    } finally {
      setChecks((n) => n + 1);
    }
  }, [t]);
  useEffect(() => { load(); }, [load]);

  const newest = data?.items[0];
  const running = newest?.status === 'RUNNING';
  useEffect(() => {
    if (waiting && newest && newest.id !== waiting.lastId) return setWaiting(null);
    if (waiting && Date.now() - waiting.since > GIVE_UP_MS) { setWaiting(null); setSlow(true); return; }
    if (!waiting && !running) return;
    const i = setTimeout(load, POLL_MS);
    return () => clearTimeout(i);
  }, [checks, waiting, running, newest, load]);

  async function start() {
    setStarting(true);
    setSlow(false);
    setError(null);
    try {
      await api('/admin/backups', { method: 'POST' });
      setWaiting({ since: Date.now(), lastId: newest?.id ?? 0 });
    } catch (e) {
      setError(message(e, t));
    } finally {
      setStarting(false);
    }
  }

  if (!data) return error ? <ErrorText error={error} /> : <p className="text-sm text-slate-500">{t.loading}</p>;
  if (!data.configured) return <Setup t={t} />;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
      <div className="space-y-4">
        <p className="max-w-2xl text-sm text-slate-700">{t.intro}</p>
        <Button disabled={starting || !!waiting || running} onClick={start}>{starting ? t.starting : t.start}</Button>
        {(waiting || running) && <p role="status" className="text-sm text-brand-800">{t.started}</p>}
        {slow && <p role="status" className="text-sm text-amber-900">{t.slow}</p>}
        <ErrorText error={error} />
        {!data.items.length && <p className="text-sm">{t.none}</p>}
        <ul className="space-y-3">
          {data.items.map((b) => (
            <li key={b.id}>
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold text-brand-950">{when(b.createdAt, locale)}</h2>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[b.status]}`}>{t[`s.${b.status}`]}</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {b.manual ? t.manual : t.auto}{b.files[0] && ` · ${t.until} ${when(b.files[0].expiresAt, locale, false)}`}
                </p>
                {b.status === 'FAILED' && <p className="mt-2 text-sm text-red-700">{t.failedHelp}</p>}
                {b.files.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {FORMATS.flatMap((f) => b.files.filter((x) => x.format === f)).map((f) => (
                      <Button key={f.id} variant="secondary" aria-label={`${t.download} ${t[`f.${f.format}`]}, ${when(b.createdAt, locale)}`} aria-expanded={open?.id === f.id} onClick={() => setOpen(open?.id === f.id ? null : f)}>
                        {t[`f.${f.format}`]} <span className="ms-1 font-normal text-slate-500">{weight(f.size, locale)}</span>
                      </Button>
                    ))}
                  </div>
                )}
                {open && b.files.some((f) => f.id === open.id) && <Download key={open.id} file={open} t={t} onClose={() => setOpen(null)} onDone={load} />}
              </Card>
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-4">
        <Card className="space-y-2 text-sm">
          <h2 className="font-semibold text-brand-950">{t.restoreTitle}</h2>
          <p>{t.restoreHelp}</p>
          <a className={LINK} href="https://github.com/Mohammedbougrine/kheddar-sauvegardes/actions/workflows/restauration.yml" target="_blank" rel="noreferrer">{t.restoreLink}</a>
        </Card>
        <Card className="text-sm">
          <h2 className="mb-2 font-semibold text-brand-950">{t.journal}</h2>
          {!data.events.length && <p className="text-slate-500">{t.noJournal}</p>}
          <ol className="space-y-2">
            {data.events.map((e) => (
              <li key={e.id}>
                <div>{t[`a.${e.action}`]} {e.file && <span dir="ltr" className="inline-block break-all">{e.file}</span>}</div>
                <div className="text-slate-500">{when(e.createdAt, locale)} {t.by} {e.actor.fullName ?? <span dir="ltr">{e.actor.phone}</span>}</div>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}

export default function BackupsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  return (
    <AdminSpace locale={locale} active="backups" title={getBackupsDict(locale).title}>
      <Backups locale={locale} />
    </AdminSpace>
  );
}
