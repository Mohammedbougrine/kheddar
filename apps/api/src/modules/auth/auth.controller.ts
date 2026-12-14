import { Body, Controller, Post, UnauthorizedException } from '@nestjs/common';
import { OtpService } from './otp.service';

@Controller('auth/otp')
export class AuthController {
  constructor(private readonly otp: OtpService) {}

  @Post('request')
  request(@Body() body: { phone: string }) {
    return this.otp.request(body.phone);
  }

  @Post('verify')
  verify(@Body() body: { phone: string; code: string }) {
    if (!this.otp.verify(body.phone, body.code)) throw new UnauthorizedException('Code invalide ou expiré');
    // TODO lot 1 : créer/charger l'utilisateur et émettre un JWT.
    return { ok: true };
  }
}
