/** Montants en centimes de MAD (entiers), jamais en flottants. */
export type Centimes = bigint;
export const CURRENCY = 'MAD' as const;

/** Bornes d'un prix de vente. */
export const MIN_PRICE_CENTS = 100;
export const MAX_PRICE_CENTS = 10_000_000;

/** Applique un pourcentage (+5, -10...) et arrondit à 10 centimes. */
export function adjustPriceCents(cents: number, percent: number): number {
  return Math.round((cents * (100 + percent)) / 1000) * 10;
}

export function formatMad(c: Centimes, locale: 'fr-MA' | 'ar-MA' = 'fr-MA'): string {
  const v = Number(c) / 100;
  return new Intl.NumberFormat(locale, { style: 'currency', currency: CURRENCY }).format(v);
}
