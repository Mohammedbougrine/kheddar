import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@kheddar/db';
import { COD_MAX_CENTS, MIN_ORDER_CENTS, ORDER_TRANSITIONS, canTransition, deliveryFeeCents, isQuarterOf, nearestQuarter, type DeliveryAddress, type OrderStatus } from '@kheddar/shared';
import { randomInt } from 'node:crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { isAdmin, type AuthUser } from '../../common/auth/auth.types';
import { OPEN_MERCHANT } from '../../common/merchants';
import type { CreateOrderDto } from './orders.dto';

const ORDER_VIEW = {
  id: true, number: true, status: true, zone: true, customerName: true, customerPhone: true, deliverySlot: true, note: true, cancelReason: true,
  paymentStatus: true, collectedCents: true, collectedAt: true, reconciledAt: true,
  subtotalCents: true, deliveryFeeCents: true, totalCents: true, deliveryAddress: true, createdAt: true, updatedAt: true,
  merchant: { select: { id: true, displayNameFr: true, displayNameAr: true, zone: true } },
  courier: { select: { id: true, user: { select: { fullName: true, phone: true } } } },
  items: { select: { id: true, productId: true, nameSnapshot: true, unitPriceCents: true, quantity: true, product: { select: { unit: true, emoji: true } } } },
  events: { select: { fromStatus: true, toStatus: true, note: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
} satisfies Prisma.OrderSelect;

/** Livreur de la flotte KHEddAR, actif, dont le compte n'est ni suspendu ni privé du rôle. */
const ASSIGNABLE_COURIER = { fleet: 'KHEDDAR', active: true, user: { suspendedAt: null, roles: { has: 'COURIER' } } } satisfies Prisma.CourierWhereInput;

/** Le commerçant ne livre pas le client : il ne reçoit pas sa position exacte. */
function withoutLocation<T extends { deliveryAddress: unknown }>(o: T): T {
  const { location: _, ...deliveryAddress } = o.deliveryAddress as DeliveryAddress;
  return { ...o, deliveryAddress };
}

const isHub = (u: AuthUser) => u.roles.includes('HUB') || isAdmin(u);

/**
 * Commandes : panier mono-commerçant, paiement à la livraison.
 * Trajet 1 : boutique -> local KHEddAR de Témara (navette du commerçant). Trajet 2 : local -> client (livreur KHEddAR, encaisse).
 */
@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(user: AuthUser, dto: CreateOrderDto) {
    if (dto.quarter && !isQuarterOf(dto.zone, dto.quarter)) throw new BadRequestException({ code: 'BAD_QUARTER', message: 'Ce quartier n’est pas dans la ville choisie' });
    if (dto.location && !nearestQuarter(dto.location)) throw new BadRequestException({ code: 'OUT_OF_AREA', message: 'Cette position est hors de notre zone de livraison' });
    const qty = new Map<string, number>();
    for (const l of dto.items) qty.set(l.productId, (qty.get(l.productId) ?? 0) + l.quantity);
    const products = await this.prisma.product.findMany({ where: { id: { in: [...qty.keys()] } } });
    if (products.length !== qty.size) throw new BadRequestException({ code: 'PRODUCT_NOT_FOUND', message: 'Un produit du panier n’existe plus' });
    const open = new Set((await this.prisma.merchant.findMany({ where: { id: { in: products.map((p) => p.merchantId) }, ...OPEN_MERCHANT }, select: { id: true } })).map((m) => m.id));
    const unavailable = products.filter((p) => !p.available || !open.has(p.merchantId));
    if (unavailable.length) throw new BadRequestException({ code: 'PRODUCT_UNAVAILABLE', message: `Produit indisponible : ${unavailable.map((p) => p.nameFr).join(', ')}` });
    const merchants = new Set(products.map((p) => p.merchantId));
    if (merchants.size !== 1) throw new BadRequestException({ code: 'MULTI_MERCHANT', message: 'Une commande ne peut contenir que les produits d’un seul commerçant' });

    // Le client ne doit jamais payer un prix différent de celui qu'il a vu dans son panier.
    const seen = new Map(dto.items.filter((l) => l.unitPriceCents !== undefined).map((l) => [l.productId, l.unitPriceCents]));
    const changed = products.filter((p) => seen.has(p.id) && seen.get(p.id) !== Number(p.priceCents));
    if (changed.length) {
      throw new ConflictException({
        code: 'PRICE_CHANGED', message: `Le prix a changé : ${changed.map((p) => p.nameFr).join(', ')}`,
        prices: changed.map((p) => ({ productId: p.id, priceCents: Number(p.priceCents) })),
      });
    }

    const subtotal = products.reduce((s, p) => s + Number(p.priceCents) * qty.get(p.id)!, 0);
    if (subtotal < MIN_ORDER_CENTS) throw new BadRequestException({ code: 'MIN_ORDER', message: `Minimum de commande : ${MIN_ORDER_CENTS / 100} MAD` });
    const fee = deliveryFeeCents(dto.zone, subtotal);
    const total = subtotal + fee;
    if (total > COD_MAX_CENTS) throw new BadRequestException({ code: 'COD_MAX', message: `Paiement à la livraison limité à ${COD_MAX_CENTS / 100} MAD par commande` });

    const d = new Date();
    const number = `KH-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(randomInt(0, 1e5)).padStart(5, '0')}`;
    return this.prisma.order.create({
      data: {
        number, customerId: user.sub, merchantId: products[0].merchantId, zone: dto.zone,
        customerName: dto.customerName.trim(), customerPhone: user.phone, deliverySlot: dto.deliverySlot ?? null, note: dto.note?.trim() || null,
        subtotalCents: BigInt(subtotal), deliveryFeeCents: BigInt(fee), totalCents: BigInt(total),
        deliveryAddress: {
          line: dto.addressLine.trim(), zone: dto.zone,
          ...(dto.quarter ? { quarter: dto.quarter } : {}),
          ...(dto.location ? { location: { lat: dto.location.lat, lng: dto.location.lng, accuracy: Math.round(dto.location.accuracy) } } : {}),
        },
        items: { create: products.map((p) => ({ productId: p.id, nameSnapshot: p.nameFr, unitPriceCents: p.priceCents, quantity: qty.get(p.id)! })) },
        events: { create: { toStatus: 'PENDING', actorId: user.sub } },
      },
      select: ORDER_VIEW,
    });
  }

  mine(user: AuthUser) {
    return this.prisma.order.findMany({ where: { customerId: user.sub }, select: ORDER_VIEW, orderBy: { createdAt: 'desc' }, take: 50 });
  }

  async get(user: AuthUser, id: string) {
    const o = await this.prisma.order.findUnique({ where: { id }, select: { ...ORDER_VIEW, customerId: true, merchantId: true, courier: { select: { id: true, userId: true, user: { select: { fullName: true, phone: true } } } } } });
    if (!o) throw new NotFoundException();
    const member = await this.prisma.merchantMember.findFirst({ where: { userId: user.sub, merchantId: o.merchantId } });
    if (o.customerId !== user.sub && !member && o.courier?.userId !== user.sub && !isHub(user)) throw new NotFoundException();
    const delivers = o.customerId === user.sub || o.courier?.userId === user.sub || isHub(user);
    return delivers ? o : withoutLocation(o);
  }

  /** Changement de statut atomique (verrou optimiste sur le statut courant) + journal. */
  private async move(id: string, from: OrderStatus, to: OrderStatus, actorId: string, extra: Prisma.OrderUpdateManyMutationInput & { courierId?: string } = {}, note?: string) {
    if (!canTransition(ORDER_TRANSITIONS, from, to)) throw new ConflictException({ code: 'BAD_TRANSITION', message: `Transition ${from} → ${to} interdite` });
    return this.prisma.$transaction(async (tx) => {
      const r = await tx.order.updateMany({ where: { id, status: from }, data: { status: to, ...extra } });
      if (r.count !== 1) throw new ConflictException({ code: 'STALE', message: 'La commande a changé entre-temps, rechargez' });
      await tx.orderEvent.create({ data: { orderId: id, fromStatus: from, toStatus: to, actorId, note: note ?? null } });
      return tx.order.findUniqueOrThrow({ where: { id }, select: ORDER_VIEW });
    });
  }

  async cancelByCustomer(user: AuthUser, id: string) {
    const o = await this.prisma.order.findFirst({ where: { id, customerId: user.sub } });
    if (!o) throw new NotFoundException();
    if (o.status !== 'PENDING') throw new ConflictException({ code: 'TOO_LATE', message: 'La commande est déjà acceptée par le commerçant' });
    return this.move(id, 'PENDING', 'CANCELLED', user.sub, { cancelReason: 'Annulée par le client', paymentStatus: 'VOIDED' });
  }

  // ---- Commerçant ----
  private async merchantId(user: AuthUser) {
    const m = await this.prisma.merchantMember.findFirst({ where: { userId: user.sub } });
    if (!m) throw new ForbiddenException({ code: 'NOT_MERCHANT', message: "Aucun commerce approuvé n'est lié à ce compte" });
    return m.merchantId;
  }

  async merchantOrders(user: AuthUser, status?: OrderStatus) {
    const merchantId = await this.merchantId(user);
    const orders = await this.prisma.order.findMany({ where: { merchantId, ...(status ? { status } : {}) }, select: ORDER_VIEW, orderBy: { createdAt: 'desc' }, take: 200 });
    return orders.map(withoutLocation);
  }

  async merchantSummary(user: AuthUser) {
    const merchantId = await this.merchantId(user);
    const [merchant, byStatus, delivered, today, products] = await Promise.all([
      this.prisma.merchant.findUniqueOrThrow({ where: { id: merchantId }, select: { id: true, displayNameFr: true, displayNameAr: true, zone: true } }),
      this.prisma.order.groupBy({ by: ['status'], where: { merchantId }, _count: true }),
      this.prisma.order.aggregate({ where: { merchantId, status: 'DELIVERED' }, _sum: { subtotalCents: true }, _count: true }),
      this.prisma.order.count({ where: { merchantId, createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }),
      this.prisma.product.count({ where: { merchantId } }),
    ]);
    return {
      merchant,
      byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count])),
      deliveredCount: delivered._count,
      deliveredSubtotalCents: delivered._sum.subtotalCents ?? 0n,
      ordersToday: today,
      products,
    };
  }

  async merchantMove(user: AuthUser, id: string, to: OrderStatus, note?: string) {
    const merchantId = await this.merchantId(user);
    const o = await this.prisma.order.findFirst({ where: { id, merchantId } });
    if (!o) throw new NotFoundException();
    const extra: Prisma.OrderUpdateManyMutationInput = {};
    if (to === 'REJECTED' || to === 'CANCELLED') Object.assign(extra, { cancelReason: note || (to === 'REJECTED' ? 'Refusée par le commerçant' : 'Annulée par le commerçant'), paymentStatus: 'VOIDED' });
    return withoutLocation(await this.move(id, o.status as OrderStatus, to, user.sub, extra, note));
  }

  // ---- Local de Témara ----
  hubOrders() {
    return this.prisma.order.findMany({
      // Vue opérations : toutes les commandes en cours (y compris chez le commerçant), les encaissements à rapprocher
      // et les commandes terminées des dernières 48 h.
      where: { OR: [
        { status: { in: ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'IN_SHUTTLE', 'AT_HUB', 'OUT_FOR_DELIVERY'] } },
        { paymentStatus: 'COLLECTED' },
        { updatedAt: { gte: new Date(Date.now() - 48 * 3600_000) } },
      ] },
      select: ORDER_VIEW, orderBy: { createdAt: 'asc' }, take: 300,
    });
  }

  hubCouriers() {
    return this.prisma.courier.findMany({
      where: ASSIGNABLE_COURIER,
      select: { id: true, zone: true, vehicle: true, user: { select: { fullName: true, phone: true } }, _count: { select: { deliveries: { where: { status: 'OUT_FOR_DELIVERY' } } } } },
    });
  }

  async hubReceive(user: AuthUser, id: string) {
    return this.move(id, 'IN_SHUTTLE', 'AT_HUB', user.sub, {}, 'Reçue au local de Témara');
  }

  async hubAssign(user: AuthUser, id: string, courierId: string) {
    const c = await this.prisma.courier.findFirst({ where: { id: courierId, ...ASSIGNABLE_COURIER } });
    if (!c) throw new BadRequestException({ code: 'COURIER', message: 'Livreur KHEddAR introuvable ou inactif' });
    return this.move(id, 'AT_HUB', 'OUT_FOR_DELIVERY', user.sub, { courierId: c.id } as never, 'Confiée au livreur KHEddAR');
  }

  async hubReconcile(user: AuthUser, id: string) {
    const r = await this.prisma.order.updateMany({ where: { id, paymentStatus: 'COLLECTED' }, data: { paymentStatus: 'RECONCILED', reconciledAt: new Date() } });
    if (r.count !== 1) throw new ConflictException({ code: 'STALE', message: 'Aucun encaissement à rapprocher pour cette commande' });
    await this.prisma.orderEvent.create({ data: { orderId: id, fromStatus: 'DELIVERED', toStatus: 'DELIVERED', actorId: user.sub, note: 'Espèces remises au local' } });
    return this.prisma.order.findUniqueOrThrow({ where: { id }, select: ORDER_VIEW });
  }

  // ---- Livreur KHEddAR ----
  private async courierOf(user: AuthUser) {
    const c = await this.prisma.courier.findUnique({ where: { userId: user.sub } });
    if (!c || !c.active || c.fleet !== 'KHEDDAR') throw new ForbiddenException({ code: 'NOT_COURIER', message: 'Compte livreur KHEddAR inactif' });
    return c;
  }

  async courierDeliveries(user: AuthUser) {
    const c = await this.courierOf(user);
    return this.prisma.order.findMany({
      where: { courierId: c.id, OR: [{ status: 'OUT_FOR_DELIVERY' }, { updatedAt: { gte: new Date(Date.now() - 24 * 3600_000) } }] },
      select: ORDER_VIEW, orderBy: { updatedAt: 'desc' },
    });
  }

  async courierDelivered(user: AuthUser, id: string, collectedCents: number) {
    const c = await this.courierOf(user);
    const o = await this.prisma.order.findFirst({ where: { id, courierId: c.id } });
    if (!o) throw new NotFoundException();
    const note = collectedCents === Number(o.totalCents) ? 'Livrée, espèces encaissées' : `Livrée, encaissé ${collectedCents / 100} MAD sur ${Number(o.totalCents) / 100} MAD (écart)`;
    return this.move(id, 'OUT_FOR_DELIVERY', 'DELIVERED', user.sub, { paymentStatus: 'COLLECTED', collectedCents: BigInt(collectedCents), collectedAt: new Date() }, note);
  }

  async courierFailed(user: AuthUser, id: string, note?: string) {
    const c = await this.courierOf(user);
    const o = await this.prisma.order.findFirst({ where: { id, courierId: c.id } });
    if (!o) throw new NotFoundException();
    return this.move(id, 'OUT_FOR_DELIVERY', 'UNDELIVERED', user.sub, { paymentStatus: 'VOIDED', cancelReason: note || 'Client absent ou refus' }, note || 'Non livrée, retour au local');
  }
}
