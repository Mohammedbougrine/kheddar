import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OtpService } from '../src/modules/auth/otp.service';
import { iceKeyOk, isIce, normalizeIce } from '@kheddar/shared';
import { missingFields } from '../src/modules/partners/partner-rules';

test('normalisation des numéros marocains', () => {
  assert.equal(OtpService.normalizePhone('06 12 34 56 78'), '+212612345678');
  assert.equal(OtpService.normalizePhone('+212712345678'), '+212712345678');
  assert.equal(OtpService.normalizePhone('00212 5 37 00 00 00'), '+212537000000');
  assert.throws(() => OtpService.normalizePhone('0812345678'));
  assert.throws(() => OtpService.normalizePhone('061234567'));
});

test('champs obligatoires des dossiers', () => {
  assert.deepEqual(missingFields('COURIER', { fullName: 'A', zone: 'RABAT', vehicle: 'moto' }), []);
  assert.deepEqual(missingFields('COURIER', { fullName: 'A', zone: 'CASABLANCA', vehicle: 'moto' }), ['zone']);
  assert.deepEqual(missingFields('MERCHANT', { legalName: ' ' }).sort(), ['contactName', 'displayNameFr', 'legalName', 'storeAddress', 'zone']);
});

import { base32Decode, base32Encode, hotp, verifyTotp } from '../src/common/crypto/totp';
import { setupStamp } from '../src/modules/auth/totp.service';
import { open, seal } from '../src/common/crypto/secret-box';

test('TOTP conforme RFC 6238 (vecteur T=59s)', () => {
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  assert.equal(base32Decode(secret).toString(), '12345678901234567890');
  assert.equal(hotp(secret, 1), '287082');
  assert.equal(verifyTotp(secret, '287082', 59_000), 1);
  assert.equal(verifyTotp(secret, '000000', 59_000), null);
});

test('nom de l’entrée 2FA daté à l’heure du Maroc', () => {
  assert.match(setupStamp(new Date('2026-12-28T14:22:05Z')), /^28\/12 1[45]:22:05$/);
  assert.notEqual(setupStamp(new Date('2026-12-28T14:22:05Z')), setupStamp(new Date('2026-12-28T14:22:06Z')));
});

test('chiffrement des secrets', () => {
  const s = seal('JBSWY3DPEHPK3PXP');
  assert.notEqual(s, 'JBSWY3DPEHPK3PXP');
  assert.equal(open(s), 'JBSWY3DPEHPK3PXP');
  const parts = s.split('.');
  parts[3] = Buffer.from('x').toString('base64');
  assert.throws(() => open(parts.join('.')));
});

test('code OTP renvoyé seulement en version de test', () => {
  assert.equal(OtpService.echoEnabled({ OTP_DEV_ECHO: 'true', APP_ENV: 'staging' }), true);
  assert.equal(OtpService.echoEnabled({ OTP_DEV_ECHO: 'true', APP_ENV: 'production' }), false);
  assert.equal(OtpService.echoEnabled({ OTP_DEV_ECHO: 'true', NODE_ENV: 'production' }), false);
  assert.equal(OtpService.echoEnabled({ OTP_DEV_ECHO: 'true', APP_ENV: 'staging', NODE_ENV: 'production' }), true); // Vercel
  assert.equal(OtpService.echoEnabled({ OTP_DEV_ECHO: 'true', SMS_PROVIDER: 'orange' }), false);
  assert.equal(OtpService.echoEnabled({}), false);
});

test('ICE : 15 chiffres et clé de contrôle', () => {
  assert.equal(normalizeIce('00 21 36 09 30 00 040'), '002136093000040');
  assert.ok(iceKeyOk('002136093000040') && iceKeyOk('001561191000066'));
  assert.equal(iceKeyOk('001561191000065'), false);
  assert.equal(isIce('00213609300004'), false);
});
