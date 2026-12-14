import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth.types';
import { OtpRequestDto, OtpVerifyDto } from './auth.dto';
import { AuthService } from './auth.service';
import { OtpService } from './otp.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly otp: OtpService, private readonly auth: AuthService) {}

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
    return this.auth.refresh(user.sub);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.sub);
  }
}
