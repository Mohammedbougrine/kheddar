import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PartnersService } from '../src/modules/partners/partners.service';
import { OtpService } from '../src/modules/auth/otp.service';

test('cycle approbation : DRAFT -> SUBMITTED -> UNDER_REVIEW -> APPROVED', () => {
  const s = new PartnersService();
  const a = s.create('MERCHANT', { name: 'Épicerie Test' }, 'u1');
  s.transition(a.id, 'SUBMITTED', 'u1');
  s.transition(a.id, 'UNDER_REVIEW', 'admin');
  assert.equal(s.transition(a.id, 'APPROVED', 'admin').status, 'APPROVED');
  assert.equal(a.history.length, 4);
});

test('transition interdite et motif obligatoire', () => {
  const s = new PartnersService();
  const a = s.create('COURIER', {}, 'u1');
  assert.throws(() => s.transition(a.id, 'APPROVED', 'admin'));
  s.transition(a.id, 'SUBMITTED', 'u1');
  s.transition(a.id, 'UNDER_REVIEW', 'admin');
  assert.throws(() => s.transition(a.id, 'REJECTED', 'admin'));
});

test('normalisation des numéros marocains', () => {
  assert.equal(OtpService.normalizePhone('06 12 34 56 78'), '+212612345678');
  assert.equal(OtpService.normalizePhone('+212712345678'), '+212712345678');
  assert.throws(() => OtpService.normalizePhone('0812345678'));
});
