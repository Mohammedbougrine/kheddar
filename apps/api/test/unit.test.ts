import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OtpService } from '../src/modules/auth/otp.service';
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
