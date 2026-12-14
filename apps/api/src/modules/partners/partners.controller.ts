import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { PartnerApplicationStatus } from '@kheddar/shared';
import { Application, PartnersService } from './partners.service';

@Controller('partner-applications')
export class PartnersController {
  constructor(private readonly svc: PartnersService) {}

  @Post()
  create(@Body() body: { kind: Application['kind']; payload: Record<string, unknown> }) {
    return this.svc.create(body.kind, body.payload ?? {}, 'anonymous');
  }

  @Get()
  list(@Query('status') status?: PartnerApplicationStatus) {
    return this.svc.list(status);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.svc.get(id);
  }

  /** Back-office : soumettre, prendre en revue, approuver, demander correction, refuser, suspendre. */
  @Post(':id/transition')
  transition(@Param('id') id: string, @Body() body: { to: PartnerApplicationStatus; note?: string }) {
    return this.svc.transition(id, body.to, 'admin', body.note);
  }
}
