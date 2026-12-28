import { Controller, Get, Header, HttpCode, Param, ParseIntPipe, Post, StreamableFile } from '@nestjs/common';
import { CurrentUser, Roles } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth.types';
import { BackupsService } from './backups.service';

/** Back-office : sauvegardes de la base (rôle ADMIN + TOTP). */
@Roles('ADMIN')
@Controller('admin/backups')
export class BackupsController {
  constructor(private readonly svc: BackupsService) {}

  @Get()
  list() {
    return this.svc.list();
  }

  @Post()
  @HttpCode(202)
  start(@CurrentUser() actor: AuthUser) {
    return this.svc.start(actor);
  }

  @Get('files/:id')
  @Header('cache-control', 'no-store')
  async download(@CurrentUser() actor: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return new StreamableFile(await this.svc.download(actor, id), { type: 'application/zip' });
  }
}
