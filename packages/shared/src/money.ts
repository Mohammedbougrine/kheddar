/** Montants en centimes de MAD (entiers), jamais en flottants. */
export type Centimes = bigint;
export const CURRENCY = 'MAD' as const;

export function formatMad(c: Centimes, locale: 'fr-MA' | 'ar-MA' = 'fr-MA'): string {
  const v = Number(c) / 100;
  return new Intl.NumberFormat(locale, { style: 'currency', currency: CURRENCY }).format(v);
}
