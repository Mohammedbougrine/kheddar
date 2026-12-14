import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, Zone } from '@kheddar/db';
import { PARTNER_TRANSITIONS, canTransition, type PartnerApplicationStatus } from '@kheddar/shared';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { AuthUser } from '../../common/auth/auth.types';
import { APPLICANT_TRANSITIONS, EDITABLE, NOTE_REQUIRED, missingFields, type Kind } from './partner-rules';

type Tx = Prisma.TransactionClient;

/** Dossiers d'approbation commerçant/livreur, persistés avec journal d'audit immuable. */
@Injectable()
export class PartnersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(user: AuthUser, kind: Kind, payload: Record<string, unknown>) {
    const open = await this.prisma.partnerApplication.findFirst({
      where: { applicantId: user.sub, kind, status: { notIn: ['REJECTED', 'CLOSED'] } },
    });
    if (open) throw new ConflictException('Un dossier de ce type est déjà ouvert');
    return this.prisma.$transaction(async (tx) => {
      const app = await tx.partnerApplication.create({
        data: { kind, applicantId: user.sub, payload: payload as Prisma.InputJsonValue },
      });
      await tx.applicationEvent.create({ data: { applicationId: app.id, toStatus: 'DRAFT', actorId: user.sub } });
      return app;
    });
  }

  mine(user: AuthUser) {
    return this.prisma.partnerApplication.findMany({ where: { applicantId: user.sub }, orderBy: { createdAt: 'desc' } });
  }

  list(status?: PartnerApplicationStatus) {
    return this.prisma.partnerApplication.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'asc' },
      include: { applicant: { select: { id: true, phone: true, fullName: true } } },
    });
  }

  async get(user: AuthUser, id: string) {
    const app = await this.prisma.partnerApplication.findUnique({
      where: { id },
      include: { events: { orderBy: { createdAt: 'asc' } }, documents: true },
    });
    if (!app || (app.applicantId !== user.sub && !user.roles.includes('ADMIN'))) throw new NotFoundException();
    return app;
  }

  async update(user: AuthUser, id: string, payload: Record<string, unknown>) {
    const app = await this.get(user, id);
    if (app.applicantId !== user.sub) throw new ForbiddenException();
    if (!EDITABLE.includes(app.status)) throw new BadRequestException('Dossier non modifiable dans cet état');
    return this.prisma.partnerApplication.update({ where: { id }, data: { payload: payload as Prisma.InputJsonValue } });
  }

  async transition(user: AuthUser, id: string, to: PartnerApplicationStatus, note?: string) {
    const app = await this.get(user, id);
    const isAdmin = user.roles.includes('ADMIN');
    const isApplicant = app.applicantId === user.sub;

    if (!canTransition(PARTNER_TRANSITIONS, app.status, to)) {
      throw new BadRequestException(`Transition interdite : ${app.status} -> ${to}`);
    }
    const applicantMove = isApplicant && (APPLICANT_TRANSITIONS[app.status] ?? []).includes(to);
    if (!applicantMove && !isAdmin) throw new ForbiddenException();
    if (NOTE_REQUIRED.includes(to) && !note?.trim()) throw new BadRequestException('Un motif est obligatoire');
    if (to === 'SUBMITTED') {
      const missing = missingFields(app.kind, app.payload as Record<string, unknown>);
      if (missing.length) throw new BadRequestException({ message: 'Champs manquants', missing });
    }

    return this.prisma.$transaction(async (tx) => {
      // Verrou optimiste : échoue si quelqu'un a changé le statut entre-temps.
      const { count } = await tx.partnerApplication.updateMany({
        where: { id, status: app.status },
        data: {
          status: to,
          reviewerNote: isAdmin && note ? note : undefined,
          submittedAt: to === 'SUBMITTED' ? new Date() : undefined,
          decidedAt: ['APPROVED', 'REJECTED'].includes(to) ? new Date() : undefined,
        },
      });
      if (count !== 1) throw new ConflictException('Le dossier a changé, rechargez-le');
      await tx.applicationEvent.create({
        data: { applicationId: id, fromStatus: app.status, toStatus: to, actorId: user.sub, note },
      });
      if (to === 'APPROVED') await this.activate(tx, id);
      if (to === 'SUSPENDED') await this.setActive(tx, id, false);
      if (to === 'CLOSED' && app.status === 'APPROVED') await this.setActive(tx, id, false);
      return tx.partnerApplication.findUniqueOrThrow({ where: { id } });
    });
  }

  /** Première approbation : crée le commerçant ou le livreur ; réactivation après suspension : le réactive. */
  private async activate(tx: Tx, id: string) {
    const app = await tx.partnerApplication.findUniqueOrThrow({ where: { id } });
    const p = app.payload as Record<string, string>;
    const role = app.kind === 'MERCHANT' ? 'MERCHANT' : 'COURIER';

    if (app.merchantId || app.courierId) return this.setActive(tx, id, true);

    if (app.kind === 'MERCHANT') {
      const merchant = await tx.merchant.create({
        data: {
          legalName: p.legalName,
          displayNameFr: p.displayNameFr,
          displayNameAr: p.displayNameAr ?? null,
          zone: p.zone as Zone,
          active: true,
          members: { create: { userId: app.applicantId, role: 'OWNER' } },
          stores: { create: { name: p.displayNameFr, address: p.storeAddress, zone: p.zone as Zone } },
        },
      });
      await tx.partnerApplication.update({ where: { id }, data: { merchantId: merchant.id } });
    } else {
      // Flotte du commerçant si le dossier vient d'une invitation commerçant (lot suivant), sinon flotte KHEddAR.
      const courier = await tx.courier.create({
        data: {
          userId: app.applicantId,
          zone: p.zone as Zone,
          vehicle: p.vehicle,
          fleet: p.merchantId ? 'MERCHANT' : 'KHEDDAR',
          merchantId: p.merchantId ?? null,
          active: true,
        },
      });
      await tx.partnerApplication.update({ where: { id }, data: { courierId: courier.id } });
    }
    const user = await tx.user.findUniqueOrThrow({ where: { id: app.applicantId } });
    if (!user.roles.includes(role)) await tx.user.update({ where: { id: user.id }, data: { roles: { push: role } } });
  }

  private async setActive(tx: Tx, id: string, active: boolean) {
    const app = await tx.partnerApplication.findUniqueOrThrow({ where: { id } });
    if (app.merchantId) await tx.merchant.update({ where: { id: app.merchantId }, data: { active } });
    if (app.courierId) await tx.courier.update({ where: { id: app.courierId }, data: { active } });
  }
}
