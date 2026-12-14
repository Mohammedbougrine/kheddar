import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('v1');
  app.enableCors();
  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('KHEddAR API').setVersion('0.1.0').build(),
  );
  SwaggerModule.setup('docs', app, doc);
  await app.listen(Number(process.env.API_PORT ?? 3001));
}
bootstrap();
