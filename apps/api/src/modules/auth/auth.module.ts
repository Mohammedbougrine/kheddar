import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OtpService } from './otp.service';
import { TotpService } from './totp.service';
import { ConsoleSmsProvider, SMS_PROVIDER } from './sms.provider';
import { OrangeSmsProvider, orangeConfigFromEnv } from './orange-sms.provider';

/** SMS_PROVIDER=orange en staging/production ; console (logs) en dev. */
function smsProvider() {
  const kind = process.env.SMS_PROVIDER ?? 'console';
  if (kind === 'orange') return new OrangeSmsProvider(orangeConfigFromEnv());
  if (kind === 'console') {
    if (process.env.NODE_ENV === 'production' || process.env.APP_ENV === 'production') throw new Error('SMS_PROVIDER=console interdit en production');
    return new ConsoleSmsProvider();
  }
  throw new Error(`SMS_PROVIDER inconnu : ${kind}`);
}

@Module({
  controllers: [AuthController],
  providers: [OtpService, AuthService, TotpService, { provide: SMS_PROVIDER, useFactory: smsProvider }],
  exports: [AuthService],
})
export class AuthModule {}
