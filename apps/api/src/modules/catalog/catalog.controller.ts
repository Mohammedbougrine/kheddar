import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Public, Roles } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth.types';
import { CatalogService } from './catalog.service';
import { AdminBulkPriceDto, AdminPriceDto, AdminProductDto, AdminProductPatchDto, BulkPriceDto, ProductDto, ProductPatchDto } from './catalog.dto';

@Controller()
export class CatalogController {
  constructor(private readonly svc: CatalogService) {}

  @Public() @Get('categories')
  categories() { return this.svc.categories(); }

  @Public() @Get('merchants')
  merchants() { return this.svc.merchants(); }

  @Public() @Get('products')
  products(@Query('category') category?: string, @Query('q') search?: string, @Query('merchant') merchant?: string, @Query('featured') featured?: string, @Query('promo') promo?: string, @Query('take') take?: string) {
    return this.svc.products({ category, search, merchant, featured: featured === 'true', promo: promo === 'true', take: take ? Number(take) || undefined : undefined });
  }

  @Public() @Get('products/:id')
  product(@Param('id', ParseUUIDPipe) id: string) { return this.svc.product(id); }

  /** Espace commerçant : mes produits. */
  @Roles('MERCHANT') @Get('merchant/products')
  mine(@CurrentUser() user: AuthUser) { return this.svc.myProducts(user); }

  @Roles('MERCHANT') @Post('merchant/products')
  create(@CurrentUser() user: AuthUser, @Body() body: ProductDto) { return this.svc.create(user, body); }

  @Roles('MERCHANT') @Patch('merchant/products/:id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: ProductPatchDto) { return this.svc.update(user, id, body); }

  @Roles('MERCHANT') @Get('merchant/products/:id/prices')
  myPriceHistory(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.myPriceHistory(user, id); }

  @Roles('MERCHANT') @Post('merchant/prices/bulk')
  bulk(@CurrentUser() user: AuthUser, @Body() body: BulkPriceDto) { return this.svc.bulkPrices(user, body); }

  /** Back-office : produits et prix de tous les commerçants. */
  @Roles('ADMIN') @Get('admin/products')
  adminProducts(@Query('q') search?: string, @Query('merchant') merchant?: string, @Query('category') category?: string, @Query('available') available?: string, @Query('page') page?: string) {
    return this.svc.adminProducts({ search, merchant, category, available: available === 'true' ? true : available === 'false' ? false : undefined, page: Math.max(1, Math.trunc(Number(page)) || 1) });
  }

  @Roles('ADMIN') @Post('admin/products')
  adminCreate(@CurrentUser() user: AuthUser, @Body() body: AdminProductDto) { return this.svc.adminCreate(user, body); }

  @Roles('ADMIN') @Patch('admin/products/:id')
  adminUpdate(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: AdminProductPatchDto) { return this.svc.adminUpdate(user, id, body); }

  @Roles('ADMIN') @Get('admin/merchants')
  adminMerchants() { return this.svc.adminMerchants(); }

  @Roles('ADMIN') @Patch('admin/products/:id/price')
  adminPrice(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: AdminPriceDto) { return this.svc.adminPrice(user, id, body); }

  @Roles('ADMIN') @Get('admin/products/:id/prices')
  adminPriceHistory(@Param('id', ParseUUIDPipe) id: string) { return this.svc.priceHistory(id); }

  @Roles('ADMIN') @Post('admin/prices/bulk')
  adminBulk(@CurrentUser() user: AuthUser, @Body() body: AdminBulkPriceDto) { return this.svc.adminBulkPrices(user, body); }
}
