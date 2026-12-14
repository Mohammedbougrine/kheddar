import { Injectable, Logger } from '@nestjs/common';

export const SMS_PROVIDER = Symbol('SMS_PROVIDER');

export interface SmsProvider {
  send(phone: string, text: string): Promise<void>;
}

/** Dev : écrit le SMS dans les logs. Le fournisseur réel (à choisir) implémentera la même interface. */
@Injectable()
export class ConsoleSmsProvider implements SmsProvider {
  private readonly logger = new Logger('SMS');
  async send(phone: string, text: string) {
    this.logger.log(`${phone} <- ${text}`);
  }
}
