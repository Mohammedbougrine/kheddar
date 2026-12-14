import { IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { PartnerApplicationStatus } from '@kheddar/shared';

export class CreateApplicationDto {
  @IsIn(['MERCHANT', 'COURIER'])
  kind!: 'MERCHANT' | 'COURIER';

  @IsObject()
  payload!: Record<string, unknown>;
}

export class UpdateApplicationDto {
  @IsObject()
  payload!: Record<string, unknown>;
}

export class TransitionDto {
  @IsIn(Object.values(PartnerApplicationStatus))
  to!: PartnerApplicationStatus;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
