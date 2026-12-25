import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { Role } from '@kheddar/shared';

const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class ListUsersDto {
  @IsOptional() @IsString() @MaxLength(100) @trim()
  q?: string;

  /** CUSTOMER : clients seulement (aucun autre rôle). */
  @IsOptional() @IsIn(Object.values(Role))
  role?: Role;

  @IsOptional() @IsIn(['active', 'suspended'])
  status?: 'active' | 'suspended';

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100_000)
  page?: number;
}

export class ChangeRoleDto {
  /** Le rôle client est commun à tous les comptes : il ne se gère pas. */
  @IsIn(['MERCHANT', 'COURIER', 'HUB', 'ADMIN'])
  role!: Role;

  @IsBoolean()
  granted!: boolean;
}

export class SuspendDto {
  @IsString() @trim() @IsNotEmpty({ message: 'Un motif est obligatoire' }) @MaxLength(1000)
  reason!: string;
}
