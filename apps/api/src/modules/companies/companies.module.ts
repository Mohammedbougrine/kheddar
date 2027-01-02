import { Module } from '@nestjs/common';
import { AdminCompaniesController, CompaniesController } from './companies.controller';
import { CompaniesService } from './companies.service';

@Module({ controllers: [CompaniesController, AdminCompaniesController], providers: [CompaniesService] })
export class CompaniesModule {}
