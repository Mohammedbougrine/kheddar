import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from './app.factory';

/** Fonction Vercel : l'application Nest est créée une fois puis réutilisée entre les requêtes. */
let handler: Promise<(req: IncomingMessage, res: ServerResponse) => void> | undefined;

export default async function vercelHandler(req: IncomingMessage, res: ServerResponse) {
  handler ??= createApp().then(async (app) => {
    await app.init();
    return app.getHttpAdapter().getInstance();
  });
  (await handler)(req, res);
}
