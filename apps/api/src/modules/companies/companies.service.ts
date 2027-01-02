import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@kheddar/db';
import { iceKeyOk, normalizeIce } from '@kheddar/shared';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { AuthUser } from '../../common/auth/auth.types';
import { phoneNeedle } from '../users/users.service';
import type { ListCompaniesDto, ReviewCompanyDto, SaveCompanyDto } from './companies.dto';

const PAGE_SIZE = 25;
const COMPANY_VIEW = {
  id: true, legalName: true, ice: true, headOffice: true, city: true, tradeRegister: true, taxId: true, contactName: true, email: true,
  status: true, reviewNote: true, reviewedAt: true, createdAt: true, updatedAt: true,
} satisfies Prisma.CompanySelect;
const ADMIN_VIEW = { ...COMPANY_VIEW, userId: true, user: { select: { phone: true, _count: { select: { orders: true } } } } } satisfies Prisma.CompanySelect;

/** Entreprises clientes : inscription par le client, vérification par KHEddAR. Chaque étape est écrite dans UserEvent. */
@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  async mine(user: AuthUser) {
    return { company: await this.prisma.company.findUnique({ where: { userId: user.sub }, select: COMPANY_VIEW }) };
  }

  save(user: AuthUser, dto: SaveCompanyDto) {
    const data = {
      legalName: dto.legalName, ice: dto.ice, headOffice: dto.headOffice, city: dto.city, contactName: dto.contactName,
      tradeRegister: dto.tradeRegister ?? null, taxId: dto.taxId ?? null, email: dto.email ?? null,
      status: 'PENDING', reviewNote: null, reviewedAt: null,
    } satisfies Prisma.CompanyUpdateInput;
    return this.prisma.$transaction(async (tx) => {
      const company = await tx.company.upsert({ where: { userId: user.sub }, update: data, create: { ...data, userId: user.sub }, select: COMPANY_VIEW });
      await tx.userEvent.create({ data: { userId: user.sub, actorId: user.sub, action: 'COMPANY_SUBMITTED', note: `${dto.legalName}, ICE ${dto.ice}` } });
      return { company };
    });
  }

  async list({ q, status, page = 1 }: ListCompaniesDto) {
    const where: Prisma.CompanyWhereInput = {};
    if (status) where.status = status;
    if (q) {
      const digits = normalizeIce(q);
      const phone = phoneNeedle(q);
      where.OR = [
        { legalName: { contains: q, mode: 'insensitive' } },
        { city: { contains: q, mode: 'insensitive' } },
        ...(/^\d+$/.test(digits) ? [{ ice: { contains: digits } }] : []),
        ...(phone ? [{ user: { phone: { contains: phone } } }] : []),
      ];
    }
    const [total, rows, groups] = await this.prisma.$transaction([
      this.prisma.company.count({ where }),
      // Les plus anciennes demandes d'abord.
      this.prisma.company.findMany({ where, select: ADMIN_VIEW, orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
      this.prisma.company.groupBy({ by: ['status'], _count: { _all: true }, orderBy: { status: 'asc' } }),
    ]);
    return {
      items: await this.withChecks(this.prisma, rows), total, page, pageSize: PAGE_SIZE,
      counts: Object.fromEntries(groups.map((g) => [g.status, (g._count as { _all: number })._all])),
    };
  }

  review(actor: AuthUser, id: string, dto: ReviewCompanyDto) {
    return this.prisma.$transaction(async (tx) => {
      const company = await tx.company.findUnique({ where: { id }, select: { userId: true } });
      if (!company) throw new NotFoundException();
      const correction = dto.status === 'NEEDS_CORRECTION';
      const { count } = await tx.company.updateMany({
        where: { id, updatedAt: new Date(dto.updatedAt) },
        data: { status: dto.status, reviewNote: correction ? dto.note : null, reviewedAt: new Date() },
      });
      if (count !== 1) throw new ConflictException({ code: 'STALE', message: 'La fiche a changé entre-temps, rechargez la page' });
      await tx.userEvent.create({ data: { userId: company.userId, actorId: actor.sub, action: correction ? 'COMPANY_CORRECTION' : 'COMPANY_VERIFIED', note: dto.note ?? null } });
      const row = await tx.company.findUniqueOrThrow({ where: { id }, select: ADMIN_VIEW });
      return (await this.withChecks(tx, [row]))[0];
    });
  }

  /** Aides à la vérification : clé de l'ICE, et autres comptes ayant déclaré le même ICE. */
  private async withChecks<T extends { ice: string }>(db: Prisma.TransactionClient, rows: T[]) {
    const same = await db.company.groupBy({ by: ['ice'], where: { ice: { in: rows.map((r) => r.ice) } }, _count: { _all: true } });
    const uses = new Map(same.map((s) => [s.ice, s._count._all]));
    return rows.map((r) => ({ ...r, iceKeyOk: iceKeyOk(r.ice), sameIceCount: (uses.get(r.ice) ?? 1) - 1 }));
  }
}
