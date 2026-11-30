import type { Car } from './cars';
import { formatLongDate, todayIso, validityState, type ValidityState } from './validation';

const ORDER: ValidityState[] = ['expired', 'soon', 'unknown', 'valid'];

/** The most urgent of a car's insurance and licence states, for the car list. */
export function worstState(car: Car, today = todayIso()): ValidityState {
  const states = [validityState(car.insurance_expires_on, today), validityState(car.licence_expires_on, today)];
  return ORDER.find((s) => states.includes(s)) ?? 'unknown';
}

export function statusLine(iso: string | null, today = todayIso()): string {
  const s = validityState(iso, today);
  if (s === 'unknown' || !iso) return 'Date not added yet';
  if (s === 'expired') return `Ran out on ${formatLongDate(iso)}`;
  return `Valid until ${formatLongDate(iso)}`;
}
