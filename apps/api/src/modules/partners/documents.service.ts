import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { StorageService } from '../../common/storage/storage.service';
import { isAdmin, type AuthUser } from '../../common/auth/auth.types';
import { EDITABLE } from './partner-rules';

export const DOCUMENT_TYPES = ['CIN_RECTO', 'CIN_VERSO', 'REGISTRE_COMMERCE', 'PATENTE', 'PERMIS', 'CARTE_GRISE', 'PHOTO', 'RIB', 'AUTRE'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export const CONTENT_TYPES: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };
export const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Pièces justificatives : le client envoie le fichier directement au stockage via un lien signé,
 * puis confirme ; l'API vérifie que l'objet existe avec le bon type et la bonne taille.
 */
@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService, private readonly storage: StorageService) {}

  private async ownEditable(user: AuthUser, applicationId: string) {
    const app = await this.prisma.partnerApplication.findUnique({ where: { id: applicationId } });
    if (!app || app.applicantId !== user.sub) throw new NotFoundException();
    if (!EDITABLE.includes(app.status)) throw new BadRequestException('Dossier non modifiable dans cet état');
    return app;
  }

  async requestUpload(user: AuthUser, applicationId: string, type: DocumentType, contentType: string, size: number) {
    await this.ownEditable(user, applicationId);
    const ext = CONTENT_TYPES[contentType];
    if (!ext) throw new BadRequestException('Formats acceptés : PDF, JPEG, PNG');
    if (size <= 0 || size > MAX_BYTES) throw new BadRequestException('Fichier de 10 Mo maximum');
    const storageKey = `applications/${applicationId}/${type.toLowerCase()}-${randomUUID()}.${ext}`;
    return { storageKey, uploadUrl: await this.storage.uploadUrl(storageKey, contentType, size), method: 'PUT', headers: { 'content-type': contentType }, expiresInSec: 300 };
  }

  async confirm(user: AuthUser, applicationId: string, type: DocumentType, storageKey: string) {
    await this.ownEditable(user, applicationId);
    if (!storageKey.startsWith(`applications/${applicationId}/`)) throw new BadRequestException('Clé invalide');
    const info = await this.storage.head(storageKey);
    if (!info) throw new BadRequestException('Fichier introuvable dans le stockage');
    if (!info.contentType || !CONTENT_TYPES[info.contentType] || !info.size || info.size > MAX_BYTES) {
      throw new BadRequestException('Fichier non conforme');
    }
    return this.prisma.applicationDocument.create({
      data: { applicationId, type, storageKey, contentType: info.contentType, sizeBytes: info.size, uploadedById: user.sub },
    });
  }

  async remove(user: AuthUser, applicationId: string, documentId: string) {
    await this.ownEditable(user, applicationId);
    const { count } = await this.prisma.applicationDocument.deleteMany({ where: { id: documentId, applicationId } });
    if (!count) throw new NotFoundException();
    return { ok: true };
  }

  /** Lien de lecture de 2 minutes, pour le demandeur ou un admin. */
  async downloadUrl(user: AuthUser, applicationId: string, documentId: string) {
    const doc = await this.prisma.applicationDocument.findFirst({ where: { id: documentId, applicationId }, include: { application: true } });
    if (!doc) throw new NotFoundException();
    if (doc.application.applicantId !== user.sub && !isAdmin(user)) throw new ForbiddenException();
    return { url: await this.storage.downloadUrl(doc.storageKey), expiresInSec: 120 };
  }
}
