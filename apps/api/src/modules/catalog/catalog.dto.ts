import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

export class ProductDto {
  @IsString() @MinLength(2) @MaxLength(120) nameFr!: string;
  @IsOptional() @IsString() @MaxLength(120) nameAr?: string;
  @IsOptional() @IsString() @MaxLength(1000) descriptionFr?: string;
  @IsOptional() @IsString() @MaxLength(1000) descriptionAr?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsString() @MaxLength(40) unit?: string;
  @IsOptional() @IsString() @MaxLength(16) emoji?: string;
  @IsOptional() @IsString() @MaxLength(500) imageUrl?: string;
  /** Prix en centimes de MAD. */
  @Type(() => Number) @IsInt() @Min(100) @Max(10_000_000) priceCents!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(10_000_000) compareAtCents?: number;
  @IsOptional() @IsBoolean() featured?: boolean;
  @IsOptional() @IsBoolean() available?: boolean;
}

export class ProductPatchDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) nameFr?: string;
  @IsOptional() @IsString() @MaxLength(120) nameAr?: string;
  @IsOptional() @IsString() @MaxLength(1000) descriptionFr?: string;
  @IsOptional() @IsString() @MaxLength(1000) descriptionAr?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsString() @MaxLength(40) unit?: string;
  @IsOptional() @IsString() @MaxLength(16) emoji?: string;
  @IsOptional() @IsString() @MaxLength(500) imageUrl?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(100) @Max(10_000_000) priceCents?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(10_000_000) compareAtCents?: number;
  @IsOptional() @IsBoolean() featured?: boolean;
  @IsOptional() @IsBoolean() available?: boolean;
}
