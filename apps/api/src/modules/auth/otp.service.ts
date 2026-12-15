import { BadRequestException, HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { isProduction } from '../../common/env';
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { SMS_PROVIDER, type SmsProvider } from './sms.provider';

/** OTP SMS stocké en base (haché), avec expiration, nombre d'essais et limite d'envoi. */
@Injectable()
export class OtpService {
  static readonly TTL_MS = 5 * 60_000;
  static readonly MAX_ATTEMPTS = 5;
  static readonly WINDOW_MS = 10 * 60_000;
  static readonly MAX_PER_WINDOW = 3;
  static readonly COOLDOWN_MS = 60_000;

  constructor(private readonly prisma: PrismaService, @Inject(SMS_PROVIDER) private readonly sms: SmsProvider) {}

  static normalizePhone(raw: string): string {
    const digits = String(raw ?? '').replace(/[^\d+]/g, '');
    const m = digits.match(/^(?:\+212|00212|0)([5-7]\d{8})$/);
    if (!m) throw new BadRequestException('Numéro marocain invalide');
    return `+212${m[1]}`;
  }

  /**
   * Version de test uniquement : renvoie le code dans la réponse (pas de SMS réel).
   * Refusé en production (APP_ENV=production, ou NODE_ENV=production sans APP_ENV), et seulement avec SMS_PROVIDER=console.
   */
  static echoEnabled(env = process.env): boolean {
    const prod = isProduction(env);
    return !prod && env.OTP_DEV_ECHO === 'true' && (env.SMS_PROVIDER ?? 'console') === 'console';
  }

  async request(rawPhone: string): Promise<{ phone: string; expiresInSec: number; devCode?: string }> {
    const phone = OtpService.normalizePhone(rawPhone);
    const now = Date.now();
    const recent = await this.prisma.otpChallenge.findMany({
      where: { phone, createdAt: { gte: new Date(now - OtpService.WINDOW_MS) } },
      orderBy: { createdAt: 'desc' },
    });
    if (recent.length >= OtpService.MAX_PER_WINDOW || (recent[0] && now - recent[0].createdAt.getTime() < OtpService.COOLDOWN_MS)) {
      throw new HttpException('Trop de demandes, réessayez plus tard', HttpStatus.TOO_MANY_REQUESTS);
    }
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.prisma.otpChallenge.create({
      data: { phone, codeHash: hash(code), expiresAt: new Date(now + OtpService.TTL_MS) },
    });
    await this.sms.send(phone, `KHEddAR : votre code est ${code}. كود التحقق: ${code}`);
    return { phone, expiresInSec: OtpService.TTL_MS / 1000, ...(OtpService.echoEnabled() ? { devCode: code } : {}) };
  }

  /** Renvoie le téléphone normalisé si le code est bon, sinon null. */
  async verify(rawPhone: string, code: string): Promise<string | null> {
    const phone = OtpService.normalizePhone(rawPhone);
    const c = await this.prisma.otpChallenge.findFirst({
      where: { phone, consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!c || c.attempts >= OtpService.MAX_ATTEMPTS) return null;
    const ok = safeEqual(c.codeHash, hash(String(code ?? '')));
    await this.prisma.otpChallenge.update({
      where: { id: c.id },
      data: ok ? { consumedAt: new Date(), attempts: { increment: 1 } } : { attempts: { increment: 1 } },
    });
    return ok ? phone : null;
  }
}

function hash(code: string) {
  return createHash('sha256').update(code).digest('hex');
}
function safeEqual(a: string, b: string) {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
