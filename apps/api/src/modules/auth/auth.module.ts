import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OtpService } from './otp.service';
import { TotpService } from './totp.service';
import { ConsoleSmsProvider, SMS_PROVIDER } from './sms.provider';

@Module({
  controllers: [AuthController],
  providers: [OtpService, AuthService, TotpService, { provide: SMS_PROVIDER, useClass: ConsoleSmsProvider }],
  exports: [AuthService],
})
export class AuthModule {}
