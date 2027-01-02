'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { OTHER_QUARTER, ZONES, ZONE_LABELS, placeFromPoint, placeLabel, quartersOf, withQuarter, type Place, type Zone } from '@kheddar/shared';
import { onPlaceDialog, readPlace, usePlace } from '../lib/shop';
import { getShop } from '../lib/shop-i18n';
import { IconCheck, IconPin } from './icons';
import { Logo } from './logo';
import { Button } from './ui';

/** Bouton « Utiliser ma position » et liste des quartiers. La position n'est demandée qu'au clic. */
export function PlaceFields({ locale, place, onChange }: { locale: string; place: Place | null; onChange: (p: Place) => void }) {
  const t = getShop(locale);
  const L = locale === 'ar' ? 'ar' : 'fr';
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function locate() {
    setMessage(null);
    if (!navigator.geolocation) { setMessage(t.positionDenied); return; }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy(false);
        const found = placeFromPoint({ lat: coords.latitude, lng: coords.longitude, accuracy: Math.round(coords.accuracy) });
        if (!found) { setMessage(t.positionOutside); return; }
        if (!found.point) setMessage(t.positionApprox(placeLabel(found, L)));
        onChange(found);
      },
      () => { setBusy(false); setMessage(t.positionDenied); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <button type="button" onClick={locate} disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-brand-700 bg-brand-50 px-4 font-semibold text-brand-800 hover:bg-brand-100 disabled:opacity-60">
          <IconPin />{busy ? t.locating : t.useMyPosition}
        </button>
        <div role="status" className="text-sm">
          {message && <p className="mt-2 text-slate-600">{message}</p>}
          {place?.point && (
            <p className="mt-2 flex items-center gap-1.5 text-brand-800">
              <IconCheck size={16} />{t.positionSaved}
              <button type="button" onClick={() => { setMessage(null); onChange({ zone: place.zone, quarter: place.quarter }); }} className="ms-1 font-semibold underline">{t.remove}</button>
            </p>
          )}
        </div>
      </div>
      <label className="block">
        <span className="mb-1 block font-bold text-brand-950">{t.chooseQuarter}</span>
        <select
          required value={place ? `${place.zone}/${place.quarter}` : ''}
          onChange={(e) => { const [zone, quarter] = e.target.value.split('/'); setMessage(null); onChange(withQuarter(place, zone as Zone, quarter)); }}
          className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
        >
          <option value="" disabled>{t.selectQuarter}</option>
          {ZONES.map((z) => (
            <optgroup key={z} label={ZONE_LABELS[z][L]}>
              {quartersOf(z).map((x) => <option key={x.id} value={`${z}/${x.id}`}>{placeLabel({ zone: z, quarter: x.id }, L)}</option>)}
              <option value={`${z}/${OTHER_QUARTER}`}>{t.otherQuarter} ({ZONE_LABELS[z][L]})</option>
            </optgroup>
          ))}
        </select>
      </label>
    </div>
  );
}

const SEEN_KEY = 'kheddar.place.seen';

/** « Où souhaitez-vous être livré ? » : proposée une fois par visite tant que le client n'a pas choisi, puis depuis l'en-tête. */
export function PlaceDialog({ locale }: { locale: string }) {
  const t = getShop(locale);
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const [, save] = usePlace();
  const [draft, setDraft] = useState<Place | null>(null);

  useEffect(() => {
    const open = () => { sessionStorage.setItem(SEEN_KEY, '1'); setDraft(readPlace()); if (!ref.current?.open) ref.current?.showModal(); };
    // Le suivi d'une commande et sa validation ne sont pas interrompus (la validation a déjà ces champs).
    if (!readPlace() && !sessionStorage.getItem(SEEN_KEY) && !/\/commandes?(\/|$)/.test(pathname)) open();
    return onPlaceDialog(open);
  }, [pathname]);

  const close = () => ref.current?.close();
  return (
    <dialog ref={ref} aria-labelledby="place-title" onClick={(e) => { if (e.target === ref.current) close(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-brand-950/60">
      <form className="space-y-4 p-5 sm:p-7" onSubmit={(e) => { e.preventDefault(); if (draft) { save(draft); close(); } }}>
        <div className="flex items-start justify-between gap-3">
          <span className="rounded-xl bg-brand-900 px-3 py-2 text-white"><Logo size={30} /></span>
          <button type="button" onClick={close} aria-label={t.close} className="flex h-11 w-11 items-center justify-center rounded-full text-xl text-slate-600 hover:bg-slate-100">✕</button>
        </div>
        <div>
          <h2 id="place-title" className="text-2xl font-extrabold text-brand-950">{t.placeTitle}</h2>
          <p className="mt-1 text-slate-600">{t.placeSub}</p>
        </div>
        <PlaceFields locale={locale} place={draft} onChange={setDraft} />
        <Button variant="accent" disabled={!draft} className="min-h-12 w-full text-base">{t.continueShopping}</Button>
        <p className="text-sm text-slate-500">{t.placeNote}</p>
      </form>
    </dialog>
  );
}
