import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatNationalId,
  formatPlate,
  formatZimPhone,
  isValidNationalId,
  isValidPlate,
  nationalIdToLoginEmail,
  normalizeNationalId,
  normalizePlate,
  normalizeZimPhone,
  parseDayMonthYear,
  passwordProblem,
  validityState,
} from './validation.ts';

test('national ID', () => {
  assert.equal(normalizeNationalId('63-2214587 f 42'), '632214587F42');
  assert.equal(isValidNationalId('63-2214587 F 42'), true);
  assert.equal(isValidNationalId('08-123456 A 12'), true);
  assert.equal(isValidNationalId('63-2214587 42'), false);
  assert.equal(isValidNationalId('hello'), false);
  assert.equal(formatNationalId('632214587f42'), '63-2214587 F 42');
  assert.equal(nationalIdToLoginEmail('63-2214587 F 42'), 'id-632214587f42@users.insurance-app.internal');
  // The same person typing their ID differently must reach the same account.
  assert.equal(nationalIdToLoginEmail('632214587F42'), nationalIdToLoginEmail('63 2214587-f-42'));
});

test('phone', () => {
  assert.equal(normalizeZimPhone('077 123 4567'), '+263771234567');
  assert.equal(normalizeZimPhone('+263 77 123 4567'), '+263771234567');
  assert.equal(normalizeZimPhone('263771234567'), '+263771234567');
  assert.equal(normalizeZimPhone('771234567'), '+263771234567');
  assert.equal(normalizeZimPhone('0242 000 000'), null);
  assert.equal(normalizeZimPhone('12345'), null);
  assert.equal(formatZimPhone('+263771234567'), '+263 77 123 4567');
});

test('password', () => {
  assert.equal(passwordProblem('demo1234'), null);
  assert.match(passwordProblem('short1') ?? '', /8 characters/);
  assert.match(passwordProblem('nonumbers') ?? '', /number/);
  assert.match(passwordProblem('12345678') ?? '', /letter/);
});

test('number plate', () => {
  assert.equal(normalizePlate('aex 4321'), 'AEX4321');
  assert.equal(formatPlate('AEX4321'), 'AEX 4321');
  assert.equal(isValidPlate('AEX 4321'), true);
  assert.equal(isValidPlate('ABC'), false);
  assert.equal(isValidPlate(''), false);
});

test('dates and validity', () => {
  assert.equal(parseDayMonthYear('5/12/2026'), '2026-12-05');
  assert.equal(parseDayMonthYear('31/02/2026'), null);
  assert.equal(parseDayMonthYear('2026-12-05'), null);
  assert.equal(validityState(null, '2026-11-29'), 'unknown');
  assert.equal(validityState('2026-11-28', '2026-11-29'), 'expired');
  assert.equal(validityState('2026-12-10', '2026-11-29'), 'soon');
  assert.equal(validityState('2027-06-01', '2026-11-29'), 'valid');
});
