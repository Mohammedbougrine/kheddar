import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { open, seal } from '../../common/crypto/secret-box';
import { generateSecret, otpauthUrl, verifyTotp } from '../../common/crypto/totp';

/** 2e facteur TOTP, obligatoire pour toute action du back-office. */
@Injectable()
export class TotpService {
  constructor(private readonly prisma: PrismaService) {}

  /** Génère (ou régénère tant que non activé) le secret à scanner dans l'application d'authentification. */
  async setup(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.totpEnabledAt) throw new BadRequestException('2FA déjà activée');
    const secret = generateSecret();
    await this.prisma.user.update({ where: { id: userId }, data: { totpSecretEnc: seal(secret) } });
    return { secret, otpauthUrl: otpauthUrl(secret, user.phone) };
  }

  async enable(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.totpEnabledAt) throw new BadRequestException('2FA déjà activée');
    if (!user.totpSecretEnc) throw new BadRequestException('Lancez d’abord la configuration');
    await this.check(user.id, user.totpSecretEnc, user.totpLastStep, code);
    await this.prisma.user.update({ where: { id: userId }, data: { totpEnabledAt: new Date() } });
  }

  async verify(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.totpEnabledAt || !user.totpSecretEnc) throw new BadRequestException('2FA non activée');
    await this.check(user.id, user.totpSecretEnc, user.totpLastStep, code);
  }

  /** Refuse un code déjà utilisé (rejeu) grâce au dernier pas accepté. */
  private async check(userId: string, sealed: string, lastStep: number | null, code: string) {
    const step = verifyTotp(open(sealed), code);
    if (step === null || (lastStep !== null && step <= lastStep)) throw new UnauthorizedException('Code invalide');
    const { count } = await this.prisma.user.updateMany({
      where: { id: userId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
      data: { totpLastStep: step },
    });
    if (!count) throw new UnauthorizedException('Code invalide');
  }
}
