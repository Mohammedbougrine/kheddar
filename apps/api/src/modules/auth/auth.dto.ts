import { IsString, Length, Matches } from 'class-validator';

export class OtpRequestDto {
  @IsString()
  @Length(9, 20)
  phone!: string;
}

export class OtpVerifyDto extends OtpRequestDto {
  @Matches(/^\d{6}$/)
  code!: string;
}

export class TotpCodeDto {
  @Matches(/^\d{6}$/)
  code!: string;
}
