import type { Zone } from './index';

/**
 * Règles commerciales du MVP. Hypothèses [H] à valider par KHEddAR (doc Flux COD) :
 * frais de livraison par zone, livraison offerte au-delà d'un seuil, minimum de commande, plafond COD.
 */
export const DELIVERY_FEE_CENTS: Record<Zone, number> = { TEMARA: 1500, RABAT: 1500, SALE: 2000, KENITRA: 3000 };
export const FREE_DELIVERY_FROM_CENTS = 35000; // livraison offerte dès 350 MAD [H]
export const MIN_ORDER_CENTS = 5000; // minimum 50 MAD [H]
export const COD_MAX_CENTS = 150000; // plafond paiement à la livraison 1 500 MAD [H]

export function deliveryFeeCents(zone: Zone, subtotalCents: number): number {
  return subtotalCents >= FREE_DELIVERY_FROM_CENTS ? 0 : DELIVERY_FEE_CENTS[zone];
}

/** Créneaux de livraison proposés [H]. */
export const DELIVERY_SLOTS = ['09:00-12:00', '12:00-15:00', '15:00-18:00', '18:00-21:00'] as const;

export const ZONE_LABELS: Record<Zone, { fr: string; ar: string }> = {
  TEMARA: { fr: 'Témara', ar: 'تمارة' },
  RABAT: { fr: 'Rabat', ar: 'الرباط' },
  SALE: { fr: 'Salé', ar: 'سلا' },
  KENITRA: { fr: 'Kénitra', ar: 'القنيطرة' },
};
