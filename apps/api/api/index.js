// Point d'entrée Vercel : toutes les requêtes sont redirigées ici (voir vercel.json).
// Le chargement est protégé : si un module ne se charge pas (dépendance manquante, ESM…),
// on renvoie la cause en JSON avec CORS au lieu d'un « FUNCTION_INVOCATION_FAILED » muet.
let handler;
let loadError;
try {
  handler = require('../dist/serverless').default;
} catch (err) {
  loadError = err;
  console.error('KHEDDAR-ECHEC chargement API :', err);
}

module.exports = (req, res) => {
  if (handler) return handler(req, res);
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-methods', 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS');
  res.setHeader('access-control-allow-headers', String(req.headers['access-control-request-headers'] || 'content-type,authorization'));
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  const msg = String((loadError && loadError.message) || loadError).split('\n')[0].slice(0, 400);
  res.statusCode = 500;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ statusCode: 500, message: `Chargement de l'API impossible : ${msg}`, code: loadError && loadError.code }));
};
