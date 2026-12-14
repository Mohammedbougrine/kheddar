import { Module } from '@nestjs/common';
import { HealthController } from './modules/health/health.controller';
import { AuthModule } from './modules/auth/auth.module';
import { PartnersModule } from './modules/partners/partners.module';

/** Monolithe modulaire : un module Nest par domaine (auth, partners, catalog, orders, delivery, payments...). */
@Module({ imports: [AuthModule, PartnersModule], controllers: [HealthController] })
export class AppModule {}
