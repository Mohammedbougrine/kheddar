import type { Prisma } from '@kheddar/db';

/**
 * Commerçant ouvert à la vente : approuvé et actif, avec au moins un gérant en état de traiter les commandes
 * (compte non suspendu, rôle commerçant conservé). Sans gérant lié, seul `active` compte.
 */
export const OPEN_MERCHANT = {
  active: true,
  OR: [{ members: { none: {} } }, { members: { some: { user: { suspendedAt: null, roles: { has: 'MERCHANT' } } } } }],
} satisfies Prisma.MerchantWhereInput;
