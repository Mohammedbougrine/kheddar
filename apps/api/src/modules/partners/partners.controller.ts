import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { PartnerApplicationStatus } from '@kheddar/shared';
import { CurrentUser, Roles } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth.types';
import { CreateApplicationDto, TransitionDto, UpdateApplicationDto } from './partners.dto';
import { PartnersService } from './partners.service';

@Controller('partner-applications')
export class PartnersController {
  constructor(private readonly svc: PartnersService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() body: CreateApplicationDto) {
    return this.svc.create(user, body.kind, body.payload);
  }

  @Get('mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.svc.mine(user);
  }

  /** Back-office : file d'attente des dossiers. */
  @Roles('ADMIN')
  @Get()
  list(@Query('status') status?: PartnerApplicationStatus) {
    return this.svc.list(status);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.svc.get(user, id);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateApplicationDto) {
    return this.svc.update(user, id, body.payload);
  }

  /** Demandeur : soumettre / fermer. Back-office : revue, approbation, correction, refus, suspension. */
  @Post(':id/transition')
  transition(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: TransitionDto) {
    return this.svc.transition(user, id, body.to, body.note);
  }
}
