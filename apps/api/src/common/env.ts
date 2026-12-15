/**
 * Environnement de production réelle ?
 * APP_ENV fait foi quand il est défini (Vercel impose NODE_ENV=production même pour la version de test,
 * qui utilise APP_ENV=staging). Sans APP_ENV, on se replie sur NODE_ENV.
 */
export function isProduction(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.APP_ENV ? env.APP_ENV === 'production' : env.NODE_ENV === 'production';
}
