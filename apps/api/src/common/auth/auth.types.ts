import { ForbiddenException } from '@nestjs/common';
import type { Role } from '@kheddar/shared';

export interface AuthUser {
  sub: string;
  phone: string;
  roles: Role[];
  /** true si le jeton a été obtenu avec le 2e facteur (TOTP). */
  mfa?: boolean;
}

/** Les droits admin exigent le rôle ADMIN ET une session validée par TOTP. */
export function isAdmin(user: AuthUser): boolean {
  return user.roles.includes('ADMIN') && user.mfa === true;
}

export const accountSuspended = () => new ForbiddenException({ code: 'ACCOUNT_SUSPENDED', message: 'Ce compte est suspendu. Contactez KHEddAR.' });
