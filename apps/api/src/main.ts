import { createApp } from './app.factory';

async function bootstrap() {
  const app = await createApp();
  await app.listen(Number(process.env.PORT ?? process.env.API_PORT ?? 3001));
}
bootstrap();
