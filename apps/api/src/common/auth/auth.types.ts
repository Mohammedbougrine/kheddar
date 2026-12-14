import type { Role } from '@kheddar/shared';

export interface AuthUser {
  sub: string;
  phone: string;
  roles: Role[];
}
