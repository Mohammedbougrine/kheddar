import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, IsUrl, IsUUID, Max, MaxLength, Min, MinLength, NotEquals, ValidateIf } from 'class-validator';
import { MAX_PRICE_CENTS, MIN_PRICE_CENTS } from '@kheddar/shared';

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
  @Type(() => Number) @IsInt() @Min(MIN_PRICE_CENTS) @Max(MAX_PRICE_CENTS) priceCents!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(MAX_PRICE_CENTS) compareAtCents?: number;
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
  @IsOptional() @Type(() => Number) @IsInt() @Min(MIN_PRICE_CENTS) @Max(MAX_PRICE_CENTS) priceCents?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(MAX_PRICE_CENTS) compareAtCents?: number;
  @IsOptional() @IsBoolean() featured?: boolean;
  @IsOptional() @IsBoolean() available?: boolean;
}

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
/** Champ que l'on peut omettre, mais pas vider : contrairement à @IsOptional, null est refusé. */
const Omittable = () => ValidateIf((_, value) => value !== undefined);

/** Champs facultatifs d'un produit géré par KHEddAR ; null efface la valeur. */
class AdminProductFields {
  @IsOptional() @Trim() @IsString() @MaxLength(120) nameAr?: string | null;
  @IsOptional() @Trim() @IsString() @MaxLength(1000) descriptionFr?: string | null;
  @IsOptional() @Trim() @IsString() @MaxLength(1000) descriptionAr?: string | null;
  @IsOptional() @IsUUID() categoryId?: string | null;
  @IsOptional() @Trim() @MaxLength(500) @IsUrl({ protocols: ['https'], require_protocol: true }, { message: 'Le lien de la photo doit commencer par https://' }) imageUrl?: string | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(MAX_PRICE_CENTS) compareAtCents?: number;
  @Omittable() @Trim() @IsString() @MinLength(1) @MaxLength(40) unit?: string;
  @Omittable() @IsBoolean() featured?: boolean;
  @Omittable() @IsBoolean() available?: boolean;
}

export class AdminProductDto extends AdminProductFields {
  @IsUUID() merchantId!: string;
  @Trim() @IsString() @MinLength(2) @MaxLength(120) nameFr!: string;
  @Type(() => Number) @IsInt() @Min(MIN_PRICE_CENTS) @Max(MAX_PRICE_CENTS) priceCents!: number;
}

export class AdminProductPatchDto extends AdminProductFields {
  @Omittable() @Trim() @IsString() @MinLength(2) @MaxLength(120) nameFr?: string;
  @Omittable() @Type(() => Number) @IsInt() @Min(MIN_PRICE_CENTS) @Max(MAX_PRICE_CENTS) priceCents?: number;
  /** Motif, exigé seulement si le prix change ; visible par le commerçant. */
  @IsOptional() @Trim() @IsString() @MaxLength(300) note?: string;
}

/** Changement de prix par KHEddAR : le motif est visible par le commerçant. */
export class AdminPriceDto {
  @Type(() => Number) @IsInt() @Min(MIN_PRICE_CENTS) @Max(MAX_PRICE_CENTS) priceCents!: number;
  /** 0 retire le prix barré ; absent, il est conservé s'il reste supérieur au prix. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(MAX_PRICE_CENTS) compareAtCents?: number;
  @IsString() @MinLength(3) @MaxLength(300) note!: string;
}

class BulkPriceBase {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ArrayUnique() @IsUUID(undefined, { each: true }) productIds!: string[];
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 1 }) @Min(-90) @Max(200) @NotEquals(0) percent!: number;
}

/** Hausse ou baisse en pourcentage sur plusieurs produits. */
export class BulkPriceDto extends BulkPriceBase {
  @IsOptional() @IsString() @MaxLength(300) note?: string;
}

/** Même opération par KHEddAR : motif obligatoire. */
export class AdminBulkPriceDto extends BulkPriceBase {
  @IsString() @MinLength(3) @MaxLength(300) note!: string;
}
