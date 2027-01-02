import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { DELIVERY_SLOTS, MAX_POINT_ACCURACY_M, QUARTERS, ZONES, type Zone } from '@kheddar/shared';

export class OrderLineDto {
  @IsUUID() productId!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(50) quantity!: number;
  /** Prix unitaire affiché au client, en centimes. S'il a changé, la commande est refusée (PRICE_CHANGED). */
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) unitPriceCents?: number;
}

/** Position partagée par le client, pour guider le livreur. */
export class LocationDto {
  @IsNumber() @Min(-90) @Max(90) lat!: number;
  @IsNumber() @Min(-180) @Max(180) lng!: number;
  /** Précision en mètres. */
  @IsNumber() @Min(0) @Max(MAX_POINT_ACCURACY_M) accuracy!: number;
}

export class CreateOrderDto {
  @ValidateNested({ each: true }) @Type(() => OrderLineDto) @ArrayMinSize(1) @ArrayMaxSize(60)
  items!: OrderLineDto[];
  @IsIn(ZONES as unknown as string[]) zone!: Zone;
  @IsOptional() @IsIn(QUARTERS.map((x) => x.id)) quarter?: string;
  @IsOptional() @ValidateNested() @Type(() => LocationDto) location?: LocationDto;
  @IsString() @MinLength(5) @MaxLength(300) addressLine!: string;
  @IsString() @MinLength(2) @MaxLength(80) customerName!: string;
  @IsOptional() @IsIn(DELIVERY_SLOTS as unknown as string[]) deliverySlot?: string;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}

export class MerchantStatusDto {
  @IsIn(['ACCEPTED', 'REJECTED', 'PREPARING', 'READY_FOR_PICKUP', 'IN_SHUTTLE', 'CANCELLED']) to!: 'ACCEPTED' | 'REJECTED' | 'PREPARING' | 'READY_FOR_PICKUP' | 'IN_SHUTTLE' | 'CANCELLED';
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}

export class AssignDto {
  @IsUUID() courierId!: string;
}

export class DeliveredDto {
  /** Montant encaissé en espèces, en centimes. */
  @Type(() => Number) @IsInt() @Min(0) @Max(10_000_000) collectedCents!: number;
}

export class NoteDto {
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}
