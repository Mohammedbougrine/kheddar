import 'reflect-metadata';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

// BigInt (montants en centimes) sérialisé en chaîne dans le JSON.
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function (this: bigint) {
  return this.toString();
};

/** Configuration commune au serveur classique (main.ts) et à la fonction Vercel (serverless.ts). */
export async function createApp(): Promise<INestApplication> {
  const deployed = process.env.NODE_ENV === 'production' || ['production', 'staging'].includes(process.env.APP_ENV ?? '') || !!process.env.VERCEL;
  if (deployed && (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'change-me')) throw new Error('JWT_SECRET manquant');
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  app.setGlobalPrefix('v1');
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  const doc = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('KHEddAR API').setVersion('0.2.0').addBearerAuth().build());
  SwaggerModule.setup('docs', app, doc);
  return app;
}
