import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth.types';
import { ChangeRoleDto, ListUsersDto, SuspendDto } from './users.dto';
import { UsersService } from './users.service';

/** Back-office : gestion des comptes (rôle ADMIN + TOTP). */
@Roles('ADMIN')
@Controller('admin/users')
export class UsersController {
  constructor(private readonly svc: UsersService) {}

  @Get()
  list(@Query() query: ListUsersDto) {
    return this.svc.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.get(id);
  }

  @Post(':id/roles')
  @HttpCode(200)
  changeRole(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: ChangeRoleDto) {
    return this.svc.changeRole(actor, id, body.role, body.granted);
  }

  @Post(':id/suspend')
  @HttpCode(200)
  suspend(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: SuspendDto) {
    return this.svc.suspend(actor, id, body.reason);
  }

  @Post(':id/reactivate')
  @HttpCode(200)
  reactivate(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.svc.reactivate(actor, id);
  }
}
