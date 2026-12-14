import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth.types';
import { OtpRequestDto, OtpVerifyDto, TotpCodeDto } from './auth.dto';
import { TotpService } from './totp.service';
import { AuthService } from './auth.service';
import { OtpService } from './otp.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly otp: OtpService, private readonly auth: AuthService, private readonly totp: TotpService) {}

  @Public()
  @Post('otp/request')
  @HttpCode(200)
  request(@Body() body: OtpRequestDto) {
    return this.otp.request(body.phone);
  }

  @Public()
  @Post('otp/verify')
  @HttpCode(200)
  verify(@Body() body: OtpVerifyDto) {
    return this.auth.login(body.phone, body.code);
  }

  /** Nouveau jeton avec les rôles à jour (par ex. après approbation d'un dossier). */
  @Post('refresh')
  @HttpCode(200)
  refresh(@CurrentUser() user: AuthUser) {
    return this.auth.refresh(user.sub, user.mfa === true);
  }

  /** 2FA : configuration (secret + lien otpauth à scanner). */
  @Post('totp/setup')
  @HttpCode(200)
  totpSetup(@CurrentUser() user: AuthUser) {
    return this.totp.setup(user.sub);
  }

  /** 2FA : activation avec un premier code ; renvoie un jeton validé. */
  @Post('totp/enable')
  @HttpCode(200)
  async totpEnable(@CurrentUser() user: AuthUser, @Body() body: TotpCodeDto) {
    await this.totp.enable(user.sub, body.code);
    return this.auth.refresh(user.sub, true);
  }

  /** 2FA : validation à chaque connexion ; renvoie un jeton validé. */
  @Post('totp/verify')
  @HttpCode(200)
  async totpVerify(@CurrentUser() user: AuthUser, @Body() body: TotpCodeDto) {
    await this.totp.verify(user.sub, body.code);
    return this.auth.refresh(user.sub, true);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.sub);
  }
}
