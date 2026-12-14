import { ZONES, type PartnerApplicationStatus } from '@kheddar/shared';

export type Kind = 'MERCHANT' | 'COURIER';

/** Transitions que le demandeur peut faire lui-même ; toutes les autres sont réservées au back-office. */
export const APPLICANT_TRANSITIONS: Partial<Record<PartnerApplicationStatus, PartnerApplicationStatus[]>> = {
  DRAFT: ['SUBMITTED', 'CLOSED'],
  NEEDS_CORRECTION: ['SUBMITTED', 'CLOSED'],
};

export const EDITABLE: PartnerApplicationStatus[] = ['DRAFT', 'NEEDS_CORRECTION'];
export const NOTE_REQUIRED: PartnerApplicationStatus[] = ['NEEDS_CORRECTION', 'REJECTED', 'SUSPENDED'];

/** Champs obligatoires à la soumission (liste provisoire, pièces justificatives au lot suivant). */
const REQUIRED: Record<Kind, string[]> = {
  MERCHANT: ['legalName', 'displayNameFr', 'zone', 'storeAddress', 'contactName'],
  COURIER: ['fullName', 'zone', 'vehicle'],
};

export function missingFields(kind: Kind, payload: Record<string, unknown>): string[] {
  const missing = REQUIRED[kind].filter((k) => typeof payload[k] !== 'string' || !(payload[k] as string).trim());
  if (typeof payload.zone === 'string' && !(ZONES as readonly string[]).includes(payload.zone)) missing.push('zone');
  return [...new Set(missing)];
}
