import { Module } from '@nestjs/common';
import { PartnersController } from './partners.controller';
import { PartnersService } from './partners.service';
import { DocumentsService } from './documents.service';

@Module({ controllers: [PartnersController], providers: [PartnersService, DocumentsService] })
export class PartnersModule {}
