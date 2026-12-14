import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

// BigInt (montants en centimes) sérialisé en chaîne dans le JSON.
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function (this: bigint) {
  return this.toString();
};

async function bootstrap() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'change-me') {
    if (process.env.NODE_ENV === 'production' || process.env.APP_ENV === 'production') throw new Error('JWT_SECRET manquant');
  }
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('v1');
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('KHEddAR API').setVersion('0.2.0').addBearerAuth().build(),
  );
  SwaggerModule.setup('docs', app, doc);
  await app.listen(Number(process.env.PORT ?? process.env.API_PORT ?? 3001));
}
bootstrap();
