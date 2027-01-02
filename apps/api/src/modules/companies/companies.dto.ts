import { Transform, Type } from 'class-transformer';
import { IsEmail, IsIn, IsInt, IsISO8601, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { COMPANY_STATUSES, normalizeIce, type CompanyStatus } from '@kheddar/shared';

const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
/** Champ facultatif : vide = non renseigné. */
const optionalText = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value));

export class SaveCompanyDto {
  @trim() @IsString() @MinLength(2, { message: 'Indiquez le nom de l’entreprise' }) @MaxLength(160)
  legalName!: string;

  @Transform(({ value }) => (typeof value === 'string' ? normalizeIce(value) : value))
  @Matches(/^\d{15}$/, { message: 'L’ICE doit contenir 15 chiffres' })
  ice!: string;

  @trim() @IsString() @MinLength(5, { message: 'Indiquez l’adresse complète du siège' }) @MaxLength(300)
  headOffice!: string;

  @trim() @IsString() @MinLength(2, { message: 'Indiquez la ville du siège' }) @MaxLength(80)
  city!: string;

  @optionalText() @IsOptional() @IsString() @MaxLength(60)
  tradeRegister?: string;

  @optionalText() @IsOptional() @IsString() @MaxLength(30)
  taxId?: string;

  @trim() @IsString() @MinLength(2, { message: 'Indiquez le nom du responsable' }) @MaxLength(80)
  contactName!: string;

  @optionalText() @IsOptional() @IsEmail({}, { message: 'Adresse e-mail invalide' }) @MaxLength(160)
  email?: string;
}

export class ListCompaniesDto {
  @IsOptional() @IsString() @MaxLength(100) @trim()
  q?: string;

  @IsOptional() @IsIn(COMPANY_STATUSES as unknown as string[])
  status?: CompanyStatus;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100_000)
  page?: number;
}

export class ReviewCompanyDto {
  @IsIn(['VERIFIED', 'NEEDS_CORRECTION'])
  status!: 'VERIFIED' | 'NEEDS_CORRECTION';

  /** `updatedAt` de la fiche affichée : on ne valide jamais des informations modifiées entre-temps. */
  @IsISO8601()
  updatedAt!: string;

  @ValidateIf((o: ReviewCompanyDto) => o.status === 'NEEDS_CORRECTION' || o.note !== undefined)
  @trim() @IsString() @IsNotEmpty({ message: 'Indiquez ce qu’il faut corriger' }) @MaxLength(1000)
  note?: string;
}
