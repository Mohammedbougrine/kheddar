import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@kheddar/db';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { AuthUser } from '../../common/auth/auth.types';
import { OPEN_MERCHANT } from '../../common/merchants';
import type { ProductDto, ProductPatchDto } from './catalog.dto';

const PUBLIC_PRODUCT = {
  id: true, nameFr: true, nameAr: true, descriptionFr: true, descriptionAr: true, unit: true, emoji: true, imageUrl: true,
  priceCents: true, compareAtCents: true, featured: true, available: true,
  category: { select: { id: true, slug: true, nameFr: true, nameAr: true, emoji: true } },
  merchant: { select: { id: true, displayNameFr: true, displayNameAr: true, zone: true } },
} satisfies Prisma.ProductSelect;

/** Catalogue public (commerçants actifs uniquement) et gestion des produits par le commerçant. */
@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  categories() {
    return this.prisma.category.findMany({
      orderBy: [{ position: 'asc' }, { nameFr: 'asc' }],
      select: { id: true, slug: true, nameFr: true, nameAr: true, emoji: true, _count: { select: { products: { where: { available: true, merchant: OPEN_MERCHANT } } } } },
    });
  }

  merchants() {
    return this.prisma.merchant.findMany({
      where: OPEN_MERCHANT,
      orderBy: { displayNameFr: 'asc' },
      select: { id: true, displayNameFr: true, displayNameAr: true, zone: true, _count: { select: { products: { where: { available: true } } } } },
    });
  }

  products(q: { category?: string; search?: string; merchant?: string; featured?: boolean; promo?: boolean; take?: number }) {
    const where: Prisma.ProductWhereInput = { available: true, merchant: OPEN_MERCHANT };
    if (q.category) where.category = { slug: q.category };
    if (q.merchant) where.merchantId = q.merchant;
    if (q.featured) where.featured = true;
    if (q.promo) where.compareAtCents = { not: null };
    if (q.search?.trim()) {
      const s = q.search.trim();
      where.OR = [{ nameFr: { contains: s, mode: 'insensitive' } }, { nameAr: { contains: s } }, { descriptionFr: { contains: s, mode: 'insensitive' } }];
    }
    return this.prisma.product.findMany({ where, select: PUBLIC_PRODUCT, orderBy: [{ featured: 'desc' }, { nameFr: 'asc' }], take: Math.min(q.take ?? 200, 200) });
  }

  async product(id: string) {
    const p = await this.prisma.product.findFirst({ where: { id, merchant: OPEN_MERCHANT }, select: PUBLIC_PRODUCT });
    if (!p) throw new NotFoundException();
    return p;
  }

  /** Commerçant dont l'utilisateur est membre (le premier, au MVP). */
  async merchantOf(user: AuthUser) {
    const m = await this.prisma.merchantMember.findFirst({ where: { userId: user.sub }, include: { merchant: true } });
    if (!m) throw new ForbiddenException({ code: 'NOT_MERCHANT', message: "Aucun commerce approuvé n'est lié à ce compte" });
    return m.merchant;
  }

  async myProducts(user: AuthUser) {
    const m = await this.merchantOf(user);
    return this.prisma.product.findMany({ where: { merchantId: m.id }, select: PUBLIC_PRODUCT, orderBy: { nameFr: 'asc' } });
  }

  async create(user: AuthUser, dto: ProductDto) {
    const m = await this.merchantOf(user);
    return this.prisma.product.create({
      data: { ...dto, merchantId: m.id, priceCents: BigInt(dto.priceCents), compareAtCents: dto.compareAtCents ? BigInt(dto.compareAtCents) : null },
      select: PUBLIC_PRODUCT,
    });
  }

  async update(user: AuthUser, id: string, dto: ProductPatchDto) {
    const m = await this.merchantOf(user);
    const p = await this.prisma.product.findFirst({ where: { id, merchantId: m.id } });
    if (!p) throw new NotFoundException();
    const { priceCents, compareAtCents, ...rest } = dto;
    return this.prisma.product.update({
      where: { id },
      data: {
        ...rest,
        ...(priceCents !== undefined ? { priceCents: BigInt(priceCents) } : {}),
        ...(compareAtCents !== undefined ? { compareAtCents: compareAtCents ? BigInt(compareAtCents) : null } : {}),
      },
      select: PUBLIC_PRODUCT,
    });
  }
}
