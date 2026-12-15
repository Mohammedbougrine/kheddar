import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from './app.factory';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

/** Fonction Vercel : l'application Nest est créée une fois puis réutilisée entre les requêtes. */
let handler: Promise<Handler> | undefined;

function cors(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-methods', 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS');
  res.setHeader('access-control-allow-headers', String(req.headers['access-control-request-headers'] ?? 'content-type,authorization'));
}

/**
 * Si l'API ne démarre pas (variable manquante, base injoignable…), on renvoie une erreur lisible
 * AVEC les en-têtes CORS : sinon le navigateur n'affiche qu'un « Failed to fetch » sans cause.
 */
function startupFailure(req: IncomingMessage, res: ServerResponse, err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  console.error('KHEDDAR-ECHEC démarrage API :', err);
  cors(req, res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  res.statusCode = 500;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ statusCode: 500, message: `Démarrage de l'API impossible : ${message.split('\n')[0].slice(0, 300)}` }));
}

export default async function vercelHandler(req: IncomingMessage, res: ServerResponse) {
  handler ??= createApp().then(async (app) => {
    await app.init();
    return app.getHttpAdapter().getInstance() as Handler;
  });
  let run: Handler;
  try {
    run = await handler;
  } catch (err) {
    handler = undefined; // nouvel essai à la prochaine requête (après correction des variables)
    startupFailure(req, res, err);
    return;
  }
  run(req, res);
}
