import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Role } from '@kheddar/shared';
import { IS_PUBLIC, ROLES } from './decorators';
import type { AuthUser } from './auth.types';

/** Garde globale : JWT obligatoire sauf @Public(), puis contrôle des rôles @Roles(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const [type, token] = String(req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) throw new UnauthorizedException();
    let user: AuthUser;
    try {
      user = await this.jwt.verifyAsync<AuthUser>(token);
    } catch {
      throw new UnauthorizedException();
    }
    req.user = user;

    const required = this.reflector.getAllAndOverride<Role[]>(ROLES, targets);
    if (required?.length) {
      const ok = required.some((r) => user.roles.includes(r) && (r !== 'ADMIN' || user.mfa === true));
      if (!ok) {
        const needsMfa = required.includes('ADMIN') && user.roles.includes('ADMIN');
        throw new ForbiddenException(needsMfa ? { code: 'MFA_REQUIRED', message: 'Validez votre code TOTP' } : undefined);
      }
    }
    return true;
  }
}
