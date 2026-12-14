import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { AuthUser } from '../../common/auth/auth.types';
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
    return { accessToken: await this.sign(user), user };
  }

  sign(user: { id: string; phone: string; roles: string[] }) {
    const payload: AuthUser = { sub: user.id, phone: user.phone, roles: user.roles as AuthUser['roles'] };
    return this.jwt.signAsync(payload);
  }

  async refresh(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return { accessToken: await this.sign(user), user };
  }

  me(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { merchantMemberships: { include: { merchant: true } }, courier: true },
    });
  }
}
