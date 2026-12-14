import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { PartnerApplicationStatus } from '@kheddar/shared';
import { CurrentUser, Roles } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth.types';
import { ConfirmDocumentDto, CreateApplicationDto, TransitionDto, UpdateApplicationDto, UploadRequestDto } from './partners.dto';
import { DocumentsService } from './documents.service';
import { PartnersService } from './partners.service';

@Controller('partner-applications')
export class PartnersController {
  constructor(private readonly svc: PartnersService, private readonly docs: DocumentsService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() body: CreateApplicationDto) {
    return this.svc.create(user, body.kind, body.payload);
  }

  @Get('mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.svc.mine(user);
  }

  /** Back-office : file d'attente des dossiers. */
  @Roles('ADMIN')
  @Get()
  list(@Query('status') status?: PartnerApplicationStatus) {
    return this.svc.list(status);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.svc.get(user, id);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateApplicationDto) {
    return this.svc.update(user, id, body.payload);
  }

  /** Demandeur : soumettre / fermer. Back-office : revue, approbation, correction, refus, suspension. */
  @Post(':id/transition')
  transition(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: TransitionDto) {
    return this.svc.transition(user, id, body.to, body.note);
  }

  /** Pièces : 1) demander un lien d'envoi, 2) envoyer le fichier en PUT, 3) confirmer. */
  @Post(':id/documents/upload-url')
  uploadUrl(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: UploadRequestDto) {
    return this.docs.requestUpload(user, id, body.type, body.contentType, body.size);
  }

  @Post(':id/documents')
  confirmDocument(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: ConfirmDocumentDto) {
    return this.docs.confirm(user, id, body.type, body.storageKey);
  }

  @Delete(':id/documents/:docId')
  removeDocument(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('docId', ParseUUIDPipe) docId: string) {
    return this.docs.remove(user, id, docId);
  }

  @Get(':id/documents/:docId/download-url')
  downloadUrl(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('docId', ParseUUIDPipe) docId: string) {
    return this.docs.downloadUrl(user, id, docId);
  }
}
