import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/** Chiffrement AES-256-GCM des secrets stockés en base (clé : APP_ENCRYPTION_KEY). */
function key(): Buffer {
  const raw = process.env.APP_ENCRYPTION_KEY;
  if (!raw && process.env.NODE_ENV === 'production') throw new Error('APP_ENCRYPTION_KEY manquante');
  return createHash('sha256').update(raw ?? 'dev-encryption-key').digest();
}

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), data.toString('base64')].join('.');
}

export function open(sealed: string): string {
  const [v, iv, tag, data] = sealed.split('.');
  if (v !== 'v1') throw new Error('Format inconnu');
  const d = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8');
}
