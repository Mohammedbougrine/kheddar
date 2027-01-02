import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, UserAction } from '@kheddar/db';
import type { Role } from '@kheddar/shared';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { AuthUser } from '../../common/auth/auth.types';
import type { ListUsersDto } from './users.dto';

type Tx = Prisma.TransactionClient;

const PAGE_SIZE = 25;
const STAFF_AND_PARTNERS: Role[] = ['MERCHANT', 'COURIER', 'HUB', 'ADMIN'];

const USER_ROW = {
  id: true, phone: true, fullName: true, roles: true, suspendedAt: true, createdAt: true,
  merchantMemberships: { select: { merchant: { select: { id: true, displayNameFr: true, displayNameAr: true, active: true } } } },
} satisfies Prisma.UserSelect;

const USER_DETAIL = {
  ...USER_ROW,
  email: true, suspendedReason: true, totpEnabledAt: true,
  courier: { select: { id: true, zone: true, vehicle: true, active: true, fleet: true, _count: { select: { deliveries: { where: { status: 'OUT_FOR_DELIVERY' } } } } } },
  _count: { select: { orders: true } },
  company: { select: { legalName: true, ice: true } },
  events: {
    select: { id: true, action: true, role: true, note: true, createdAt: true, actor: { select: { phone: true, fullName: true } } },
    orderBy: { createdAt: 'desc' }, take: 50,
  },
} satisfies Prisma.UserSelect;

/** Partie comparable d'un numéro saisi : « 06 12 34 », « +212612… » et « 00212612… » donnent « 612… ». */
export function phoneNeedle(q: string): string | null {
  if (!/^[\d\s+().-]+$/.test(q)) return null;
  return q.replace(/\D/g, '').replace(/^(00212|212|0)/, '') || null;
}

/** Comptes : recherche, rôles, suspension. Chaque changement est journalisé dans UserEvent. */
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list({ q, role, status, page = 1 }: ListUsersDto) {
    const where: Prisma.UserWhereInput = {};
    if (role === 'CUSTOMER') where.NOT = { roles: { hasSome: STAFF_AND_PARTNERS } };
    else if (role) where.roles = { has: role };
    if (status) where.suspendedAt = status === 'suspended' ? { not: null } : null;
    if (q) {
      const phone = phoneNeedle(q);
      where.OR = phone
        ? [{ phone: { contains: phone } }]
        : [
            { fullName: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
            { merchantMemberships: { some: { merchant: { OR: [{ displayNameFr: { contains: q, mode: 'insensitive' } }, { displayNameAr: { contains: q } }] } } } },
          ];
    }
    const [total, items] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({ where, select: USER_ROW, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    ]);
    return { items, total, page, pageSize: PAGE_SIZE };
  }

  async get(id: string) {
    return this.detail(this.prisma, id);
  }

  changeRole(actor: AuthUser, id: string, role: Role, granted: boolean) {
    return this.change(actor, id, async (tx, user) => {
      if (user.roles.includes(role) === granted) throw new ConflictException({ code: 'STALE', message: 'Le compte a changé entre-temps, rechargez' });
      if (!granted && role === 'ADMIN' && id === actor.sub) throw new ForbiddenException({ code: 'SELF', message: 'Vous ne pouvez pas retirer votre propre accès administrateur' });
      // Commerçant et livreur passent par un dossier approuvé ; ici on ne peut que rendre un rôle retiré.
      const approved = role === 'MERCHANT' ? user.merchantMemberships.length > 0 : role === 'COURIER' ? !!user.courier : true;
      if (granted && !approved) throw new ConflictException({ code: 'APPLICATION_REQUIRED', message: 'Ce rôle s’obtient par un dossier partenaire approuvé' });
      await tx.user.update({ where: { id }, data: { roles: { set: granted ? [...user.roles, role] : user.roles.filter((r) => r !== role) } } });
      return { action: granted ? 'ROLE_GRANTED' : 'ROLE_REVOKED', role };
    });
  }

  suspend(actor: AuthUser, id: string, reason: string) {
    return this.change(actor, id, async (tx, user) => {
      if (id === actor.sub) throw new ForbiddenException({ code: 'SELF', message: 'Vous ne pouvez pas suspendre votre propre compte' });
      if (user.suspendedAt) throw new ConflictException({ code: 'STALE', message: 'Ce compte est déjà suspendu' });
      await tx.user.update({ where: { id }, data: { suspendedAt: new Date(), suspendedReason: reason } });
      return { action: 'SUSPENDED', note: reason };
    });
  }

  reactivate(actor: AuthUser, id: string) {
    return this.change(actor, id, async (tx, user) => {
      if (!user.suspendedAt) throw new ConflictException({ code: 'STALE', message: 'Ce compte est déjà actif' });
      await tx.user.update({ where: { id }, data: { suspendedAt: null, suspendedReason: null } });
      return { action: 'REACTIVATED' };
    });
  }

  /**
   * Applique un changement et l'écrit au journal dans la même transaction. Le verrou fait passer les changements un par un :
   * avec la relecture de l'auteur, deux administrateurs ne peuvent pas se retirer l'accès mutuellement et laisser la plateforme sans admin.
   */
  private change(actor: AuthUser, id: string, apply: (tx: Tx, user: Awaited<ReturnType<UsersService['detail']>>) => Promise<{ action: UserAction; role?: Role; note?: string }>) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('kheddar.users'))`;
      const author = await tx.user.findUnique({ where: { id: actor.sub }, select: { roles: true, suspendedAt: true } });
      if (!author?.roles.includes('ADMIN') || author.suspendedAt) throw new ForbiddenException();
      const event = await apply(tx, await this.detail(tx, id));
      await tx.userEvent.create({ data: { userId: id, actorId: actor.sub, ...event } });
      return this.detail(tx, id);
    });
  }

  private async detail(db: Tx, id: string) {
    const user = await db.user.findUnique({ where: { id }, select: USER_DETAIL });
    if (!user) throw new NotFoundException();
    return user;
  }
}
