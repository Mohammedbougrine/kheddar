import { SetMetadata, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Role } from '@kheddar/shared';

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';

/** Route accessible sans jeton. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Route réservée à au moins un des rôles. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);
/** Utilisateur authentifié courant. */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user);
