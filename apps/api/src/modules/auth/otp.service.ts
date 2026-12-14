import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { createHash, randomInt } from 'node:crypto';

interface Challenge { codeHash: string; expiresAt: number; attempts: number }

/**
 * OTP par SMS (squelette). Stockage mémoire en attendant Prisma/Redis ;
 * fournisseur SMS à choisir (SMS_PROVIDER=console en dev).
 */
@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);
  private readonly store = new Map<string, Challenge>();
  static readonly TTL_MS = 5 * 60_000;
  static readonly MAX_ATTEMPTS = 5;

  static normalizePhone(raw: string): string {
    const digits = raw.replace(/[^\d+]/g, '');
    const m = digits.match(/^(?:\+212|00212|0)([5-7]\d{8})$/);
    if (!m) throw new BadRequestException('Numéro marocain invalide');
    return `+212${m[1]}`;
  }

  request(rawPhone: string): { phone: string; expiresInSec: number } {
    const phone = OtpService.normalizePhone(rawPhone);
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    this.store.set(phone, { codeHash: hash(code), expiresAt: Date.now() + OtpService.TTL_MS, attempts: 0 });
    if ((process.env.SMS_PROVIDER ?? 'console') === 'console') this.logger.log(`OTP ${phone}: ${code}`);
    return { phone, expiresInSec: OtpService.TTL_MS / 1000 };
  }

  verify(rawPhone: string, code: string): boolean {
    const phone = OtpService.normalizePhone(rawPhone);
    const c = this.store.get(phone);
    if (!c || c.expiresAt < Date.now() || c.attempts >= OtpService.MAX_ATTEMPTS) return false;
    c.attempts++;
    if (c.codeHash !== hash(code)) return false;
    this.store.delete(phone);
    return true;
  }
}

function hash(code: string) {
  return createHash('sha256').update(code).digest('hex');
}
