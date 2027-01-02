import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth.types';
import { ListCompaniesDto, ReviewCompanyDto, SaveCompanyDto } from './companies.dto';
import { CompaniesService } from './companies.service';

/** Entreprise cliente liée au compte connecté. */
@Controller('companies')
export class CompaniesController {
  constructor(private readonly svc: CompaniesService) {}

  /** `company` vaut null tant que le compte n'a pas inscrit d'entreprise. */
  @Get('mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.svc.mine(user);
  }

  /** Inscription, puis modification : dans les deux cas l'entreprise (re)passe en vérification. */
  @Put('mine')
  save(@CurrentUser() user: AuthUser, @Body() body: SaveCompanyDto) {
    return this.svc.save(user, body);
  }
}

/** Back-office : vérification des entreprises (rôle ADMIN + TOTP). */
@Roles('ADMIN')
@Controller('admin/companies')
export class AdminCompaniesController {
  constructor(private readonly svc: CompaniesService) {}

  @Get()
  list(@Query() query: ListCompaniesDto) {
    return this.svc.list(query);
  }

  @Post(':id/review')
  @HttpCode(200)
  review(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: ReviewCompanyDto) {
    return this.svc.review(actor, id, body);
  }
}
