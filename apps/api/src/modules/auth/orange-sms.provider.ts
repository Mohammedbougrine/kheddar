import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import type { SmsProvider } from './sms.provider';

export interface OrangeSmsConfig {
  /** Base de l'API (par défaut l'API Orange Developer). L'offre Orange Maroc peut fournir une autre adresse. */
  baseUrl: string;
  tokenUrl: string;
  /** « Authorization header » fourni par Orange (Basic base64(client_id:client_secret)). */
  authHeader: string;
  /** Numéro émetteur attribué par Orange, ex. +2120000. */
  senderAddress: string;
  /** Nom d'expéditeur validé par Orange (11 caractères alphanumériques max), ex. KHEDDAR. */
  senderName?: string;
}

export function orangeConfigFromEnv(env = process.env): OrangeSmsConfig {
  const missing = ['ORANGE_SMS_AUTH_HEADER', 'ORANGE_SMS_SENDER'].filter((k) => !env[k]);
  if (missing.length) throw new Error(`Configuration SMS Orange incomplète : ${missing.join(', ')}`);
  const baseUrl = env.ORANGE_SMS_BASE_URL ?? 'https://api.orange.com';
  return {
    baseUrl,
    tokenUrl: env.ORANGE_SMS_TOKEN_URL ?? `${baseUrl}/oauth/v3/token`,
    authHeader: env.ORANGE_SMS_AUTH_HEADER!,
    senderAddress: env.ORANGE_SMS_SENDER!,
    senderName: env.ORANGE_SMS_SENDER_NAME || undefined,
  };
}

/**
 * Envoi par l'API SMS d'Orange (format OneAPI : jeton OAuth2 client_credentials puis
 * POST /smsmessaging/v1/outbound/tel:+EMETTEUR/requests). Le jeton (1 h) est mis en cache.
 */
@Injectable()
export class OrangeSmsProvider implements SmsProvider {
  private readonly logger = new Logger('OrangeSMS');
  private token: { value: string; expiresAt: number } | null = null;

  constructor(private readonly cfg: OrangeSmsConfig, private readonly http: typeof fetch = fetch) {
    if (cfg.senderName && !/^[A-Za-z0-9 ]{1,11}$/.test(cfg.senderName)) {
      throw new Error('ORANGE_SMS_SENDER_NAME : 11 caractères alphanumériques maximum');
    }
  }

  private async accessToken(force = false): Promise<string> {
    if (!force && this.token && this.token.expiresAt > Date.now() + 60_000) return this.token.value;
    const res = await this.http(this.cfg.tokenUrl, {
      method: 'POST',
      headers: { authorization: this.cfg.authHeader, 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: 'grant_type=client_credentials',
    });
    if (!res.ok) {
      this.logger.error(`Jeton refusé (${res.status})`);
      throw new ServiceUnavailableException('Service SMS indisponible');
    }
    const body = (await res.json()) as { access_token: string; expires_in?: number };
    this.token = { value: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 };
    return this.token.value;
  }

  async send(phone: string, text: string): Promise<void> {
    const sender = `tel:${this.cfg.senderAddress}`;
    const url = `${this.cfg.baseUrl}/smsmessaging/v1/outbound/${encodeURIComponent(sender)}/requests`;
    const body = JSON.stringify({
      outboundSMSMessageRequest: {
        address: `tel:${phone}`,
        senderAddress: sender,
        ...(this.cfg.senderName ? { senderName: this.cfg.senderName } : {}),
        outboundSMSTextMessage: { message: text },
      },
    });
    const post = async (token: string) =>
      this.http(url, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body });

    let res = await post(await this.accessToken());
    if (res.status === 401) res = await post(await this.accessToken(true));
    if (!res.ok) {
      // Ne jamais journaliser le texte (il contient le code OTP).
      this.logger.error(`Envoi refusé vers ${phone.slice(0, 6)}**** (${res.status}) ${await res.text().catch(() => '')}`);
      throw new ServiceUnavailableException('Service SMS indisponible');
    }
  }
}
