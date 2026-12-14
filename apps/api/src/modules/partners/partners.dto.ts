import { IsIn, IsInt, IsObject, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { DOCUMENT_TYPES, type DocumentType } from './documents.service';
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

export class UploadRequestDto {
  @IsIn(DOCUMENT_TYPES as unknown as string[])
  type!: DocumentType;

  @IsString()
  contentType!: string;

  @IsInt()
  @Min(1)
  size!: number;
}

export class ConfirmDocumentDto {
  @IsIn(DOCUMENT_TYPES as unknown as string[])
  type!: DocumentType;

  @IsString()
  @MaxLength(300)
  storageKey!: string;
}
