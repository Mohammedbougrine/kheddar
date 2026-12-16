import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Public, Roles } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth.types';
import { CatalogService } from './catalog.service';
import { ProductDto, ProductPatchDto } from './catalog.dto';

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
}
