import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../common/prisma/prisma.service';
import { accountSuspended, type AuthUser } from '../../common/auth/auth.types';
import { OtpService } from './otp.service';

@Injectable()
export class AuthService {
  constructor(private readonly otp: OtpService, private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  /** Vérifie l'OTP, crée le compte client à la première connexion, renvoie un JWT. */
  async login(phone: string, code: string) {
    const normalized = await this.otp.verify(phone, code);
    if (!normalized) throw new UnauthorizedException('Code invalide ou expiré');
    const user = await this.prisma.user.upsert({
      where: { phone: normalized },
      update: {},
      create: { phone: normalized, roles: ['CUSTOMER'] },
    });
    if (user.suspendedAt) throw accountSuspended();
    return { accessToken: await this.sign(user), user: publicUser(user) };
  }

  sign(user: { id: string; phone: string; roles: string[] }, mfa = false) {
    const payload: AuthUser = { sub: user.id, phone: user.phone, roles: user.roles as AuthUser['roles'], mfa };
    return this.jwt.signAsync(payload);
  }

  /** Rôles relus en base ; le 2e facteur déjà validé est conservé. */
  async refresh(userId: string, mfa = false) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return { accessToken: await this.sign(user, mfa), user: publicUser(user) };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { merchantMemberships: { include: { merchant: true } }, courier: true },
    });
    return publicUser(user);
  }
}

/** Jamais de secret TOTP dans les réponses. */
function publicUser<T extends { totpSecretEnc?: string | null; totpLastStep?: number | null; totpEnabledAt?: Date | null }>(u: T) {
  const { totpSecretEnc, totpLastStep, ...rest } = u;
  return { ...rest, totpEnabled: !!u.totpEnabledAt };
}
