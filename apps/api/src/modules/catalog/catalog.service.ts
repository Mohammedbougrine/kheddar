import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@kheddar/db';
import { MAX_PRICE_CENTS, MIN_PRICE_CENTS, adjustPriceCents } from '@kheddar/shared';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { AuthUser } from '../../common/auth/auth.types';
import { OPEN_MERCHANT } from '../../common/merchants';
import type { AdminBulkPriceDto, AdminPriceDto, AdminProductDto, AdminProductPatchDto, BulkPriceDto, ProductDto, ProductPatchDto } from './catalog.dto';

const PUBLIC_PRODUCT = {
  id: true, nameFr: true, nameAr: true, descriptionFr: true, descriptionAr: true, unit: true, emoji: true, imageUrl: true,
  priceCents: true, compareAtCents: true, featured: true, available: true,
  category: { select: { id: true, slug: true, nameFr: true, nameAr: true, emoji: true } },
  merchant: { select: { id: true, displayNameFr: true, displayNameAr: true, zone: true } },
} satisfies Prisma.ProductSelect;

type PriceInput = { priceCents?: number; compareAtCents?: number };
type PriceActor = { id: string; role: 'MERCHANT' | 'ADMIN'; note?: string };

/** Catalogue public (commerçants actifs uniquement) et gestion des produits par le commerçant et par KHEddAR. */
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
    return this.createProduct({ ...dto, merchantId: m.id }, { id: user.sub, role: 'MERCHANT' });
  }

  private createProduct(dto: ProductDto & { merchantId: string } | AdminProductDto, actor: PriceActor) {
    const compareAt = dto.compareAtCents ? BigInt(dto.compareAtCents) : null;
    this.checkCompareAt(BigInt(dto.priceCents), compareAt);
    return this.prisma.product.create({
      data: {
        ...dto, priceCents: BigInt(dto.priceCents), compareAtCents: compareAt,
        priceChanges: { create: { newPriceCents: BigInt(dto.priceCents), newCompareAtCents: compareAt, actorId: actor.id, actorRole: actor.role } },
      },
      select: PUBLIC_PRODUCT,
    });
  }

  async update(user: AuthUser, id: string, dto: ProductPatchDto) {
    const m = await this.merchantOf(user);
    const { priceCents, compareAtCents, ...rest } = dto;
    return this.prisma.$transaction(async (tx) => {
      const [p] = await this.lockProducts(tx, [id], m.id);
      if (!p) throw new NotFoundException();
      await this.setPrice(tx, p, { priceCents, compareAtCents }, { id: user.sub, role: 'MERCHANT' });
      return tx.product.update({ where: { id }, data: rest, select: PUBLIC_PRODUCT });
    });
  }

  // ---- Produits : back-office ----
  private async checkCategory(id?: string | null) {
    if (id && !(await this.prisma.category.count({ where: { id } }))) throw new BadRequestException({ code: 'CATEGORY_NOT_FOUND', message: 'Rayon introuvable, rechargez la page' });
  }

  async adminCreate(user: AuthUser, dto: AdminProductDto) {
    if (!(await this.prisma.merchant.count({ where: { id: dto.merchantId } }))) throw new BadRequestException({ code: 'MERCHANT_NOT_FOUND', message: 'Commerçant introuvable, rechargez la page' });
    await this.checkCategory(dto.categoryId);
    return this.createProduct(dto, { id: user.sub, role: 'ADMIN' });
  }

  async adminUpdate(user: AuthUser, id: string, dto: AdminProductPatchDto) {
    const { priceCents, compareAtCents, note, ...rest } = dto;
    await this.checkCategory(rest.categoryId);
    return this.prisma.$transaction(async (tx) => {
      const [p] = await this.lockProducts(tx, [id]);
      if (!p) throw new NotFoundException();
      const priceChanged = await this.setPrice(tx, p, { priceCents, compareAtCents }, { id: user.sub, role: 'ADMIN', note });
      // Comme sur la page Prix ; l'exception annule toute la transaction.
      if (priceChanged && (note ?? '').length < 3) throw new BadRequestException({ code: 'REASON_REQUIRED', message: 'Indiquez le motif du changement de prix (3 caractères minimum)' });
      return tx.product.update({ where: { id }, data: rest, select: PUBLIC_PRODUCT });
    });
  }

  // ---- Prix ----
  private checkCompareAt(price: bigint, compareAt: bigint | null) {
    if (compareAt !== null && compareAt <= price) throw new BadRequestException({ code: 'COMPARE_AT_TOO_LOW', message: 'Le prix barré doit être supérieur au prix de vente' });
  }

  /** Verrouille les produits le temps de la transaction : deux changements simultanés sont journalisés l'un après l'autre. */
  private async lockProducts(tx: Prisma.TransactionClient, ids: string[], merchantId?: string) {
    await tx.$queryRaw`SELECT id FROM "Product" WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
    return tx.product.findMany({ where: { id: { in: ids }, ...(merchantId ? { merchantId } : {}) }, select: { id: true, nameFr: true, priceCents: true, compareAtCents: true } });
  }

  /** Seul point de passage pour changer un prix existant : contrôle du prix barré puis journal. Les commandes passées gardent leur prix (OrderItem.unitPriceCents). */
  private async setPrice(tx: Prisma.TransactionClient, p: { id: string; priceCents: bigint; compareAtCents: bigint | null }, input: PriceInput, actor: PriceActor) {
    const price = input.priceCents !== undefined ? BigInt(input.priceCents) : p.priceCents;
    let compareAt = p.compareAtCents;
    if (input.compareAtCents !== undefined) {
      compareAt = input.compareAtCents ? BigInt(input.compareAtCents) : null;
      this.checkCompareAt(price, compareAt);
    } else if (compareAt !== null && compareAt <= price) compareAt = null; // la promotion n'a plus de sens
    if (price === p.priceCents && compareAt === p.compareAtCents) return false;
    await tx.product.update({ where: { id: p.id }, data: { priceCents: price, compareAtCents: compareAt } });
    await tx.productPriceChange.create({
      data: { productId: p.id, oldPriceCents: p.priceCents, newPriceCents: price, oldCompareAtCents: p.compareAtCents, newCompareAtCents: compareAt, actorId: actor.id, actorRole: actor.role, note: actor.note?.trim() || null },
    });
    return true;
  }

  /** Tout ou rien : si un produit est introuvable ou sort des bornes, aucun prix ne change. */
  private async applyBulk(dto: BulkPriceDto, actor: PriceActor, merchantId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const products = await this.lockProducts(tx, dto.productIds, merchantId);
      if (products.length !== dto.productIds.length) throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'Un des produits choisis est introuvable, rechargez la page' });
      let updated = 0;
      for (const p of products) {
        const priceCents = adjustPriceCents(Number(p.priceCents), dto.percent);
        if (priceCents < MIN_PRICE_CENTS || priceCents > MAX_PRICE_CENTS) throw new BadRequestException({ code: 'PRICE_OUT_OF_RANGE', message: `Prix hors limites pour « ${p.nameFr} » (minimum ${MIN_PRICE_CENTS / 100} DH)` });
        if (await this.setPrice(tx, p, { priceCents }, actor)) updated++;
      }
      return { updated };
    }, { timeout: 30_000 });
  }

  async bulkPrices(user: AuthUser, dto: BulkPriceDto) {
    const m = await this.merchantOf(user);
    return this.applyBulk(dto, { id: user.sub, role: 'MERCHANT', note: dto.note }, m.id);
  }

  adminBulkPrices(user: AuthUser, dto: AdminBulkPriceDto) {
    return this.applyBulk(dto, { id: user.sub, role: 'ADMIN', note: dto.note });
  }

  async adminPrice(user: AuthUser, id: string, dto: AdminPriceDto) {
    return this.prisma.$transaction(async (tx) => {
      const [p] = await this.lockProducts(tx, [id]);
      if (!p) throw new NotFoundException();
      await this.setPrice(tx, p, dto, { id: user.sub, role: 'ADMIN', note: dto.note });
      return tx.product.findUniqueOrThrow({ where: { id }, select: PUBLIC_PRODUCT });
    });
  }

  priceHistory(productId: string) {
    return this.prisma.productPriceChange.findMany({
      where: { productId }, orderBy: { createdAt: 'desc' }, take: 50,
      select: { id: true, oldPriceCents: true, newPriceCents: true, oldCompareAtCents: true, newCompareAtCents: true, actorRole: true, note: true, createdAt: true },
    });
  }

  async myPriceHistory(user: AuthUser, id: string) {
    const m = await this.merchantOf(user);
    if (!(await this.prisma.product.count({ where: { id, merchantId: m.id } }))) throw new NotFoundException();
    return this.priceHistory(id);
  }

  /** Tous les produits, y compris indisponibles ou de commerçants suspendus. */
  async adminProducts(q: { search?: string; merchant?: string; category?: string; available?: boolean; page: number }) {
    const pageSize = 50;
    const s = q.search?.trim();
    const where: Prisma.ProductWhereInput = {
      ...(q.merchant ? { merchantId: q.merchant } : {}),
      ...(q.category ? { category: { slug: q.category } } : {}),
      ...(q.available !== undefined ? { available: q.available } : {}),
      ...(s ? { OR: [{ nameFr: { contains: s, mode: 'insensitive' } }, { nameAr: { contains: s } }] } : {}),
    };
    const [total, items] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({ where, select: PUBLIC_PRODUCT, orderBy: [{ merchant: { displayNameFr: 'asc' } }, { nameFr: 'asc' }, { id: 'asc' }], skip: (q.page - 1) * pageSize, take: pageSize }),
    ]);
    return { total, pageSize, items };
  }

  adminMerchants() {
    return this.prisma.merchant.findMany({ orderBy: { displayNameFr: 'asc' }, select: { id: true, displayNameFr: true, displayNameAr: true, zone: true } });
  }
}
