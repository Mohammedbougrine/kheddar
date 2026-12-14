/**
 * Statuts partagés entre API, web et mobile.
 * Source : docs « Machines à états v0.1 » et « Approbation partenaires v0.1 » (non encore validés).
 */
export const OrderStatus = {
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  PREPARING: 'PREPARING',
  READY_FOR_PICKUP: 'READY_FOR_PICKUP',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  UNDELIVERED: 'UNDELIVERED',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

/** Transitions autorisées de la commande (agrégat maître). */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
  ACCEPTED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY_FOR_PICKUP', 'CANCELLED'],
  READY_FOR_PICKUP: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'UNDELIVERED'],
  DELIVERED: [],
  REJECTED: [],
  CANCELLED: [],
  UNDELIVERED: [],
};

export const PartnerApplicationStatus = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  UNDER_REVIEW: 'UNDER_REVIEW',
  NEEDS_CORRECTION: 'NEEDS_CORRECTION',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
  CLOSED: 'CLOSED',
} as const;
export type PartnerApplicationStatus =
  (typeof PartnerApplicationStatus)[keyof typeof PartnerApplicationStatus];

export const PARTNER_TRANSITIONS: Record<PartnerApplicationStatus, PartnerApplicationStatus[]> = {
  DRAFT: ['SUBMITTED', 'CLOSED'],
  SUBMITTED: ['UNDER_REVIEW', 'CLOSED'],
  UNDER_REVIEW: ['APPROVED', 'NEEDS_CORRECTION', 'REJECTED'],
  NEEDS_CORRECTION: ['SUBMITTED', 'CLOSED'],
  APPROVED: ['SUSPENDED', 'CLOSED'],
  SUSPENDED: ['APPROVED', 'CLOSED'],
  REJECTED: ['CLOSED'],
  CLOSED: [],
};

export function canTransition<S extends string>(map: Record<S, S[]>, from: S, to: S): boolean {
  return map[from]?.includes(to) ?? false;
}
