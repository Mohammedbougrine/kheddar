import './common/bigint-json';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { HealthController } from './modules/health/health.controller';
import { AuthModule } from './modules/auth/auth.module';
import { PartnersModule } from './modules/partners/partners.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { OrdersModule } from './modules/orders/orders.module';
import { UsersModule } from './modules/users/users.module';
import { BackupsModule } from './modules/backups/backups.module';
import { CompaniesModule } from './modules/companies/companies.module';
import { PrismaModule } from './common/prisma/prisma.service';
import { AuthGuard } from './common/auth/auth.guard';
import { StorageModule } from './common/storage/storage.service';

/** Monolithe modulaire : un module Nest par domaine (auth, partners, catalog, orders, delivery, payments...). */
@Module({
  imports: [
    PrismaModule,
    StorageModule,
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET ?? 'dev-secret',
      signOptions: { expiresIn: '7d' },
    }),
    AuthModule,
    PartnersModule,
    CatalogModule,
    OrdersModule,
    UsersModule,
    BackupsModule,
    CompaniesModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
