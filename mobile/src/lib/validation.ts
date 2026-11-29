// Checks and tidy-ups for what people type in. Kept free of React so it can be tested on its own.

// ---------- National ID ----------
// Zimbabwe national ID numbers look like "63-2214587 F 42":
// 2-digit district code, 6 or 7 digits, a check letter, then a 2-digit district of origin.

export function normalizeNationalId(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

export function isValidNationalId(input: string): boolean {
  return /^\d{8,9}[A-Z]\d{2}$/.test(normalizeNationalId(input));
}

/** "632214587F42" -> "63-2214587 F 42" */
export function formatNationalId(input: string): string {
  const id = normalizeNationalId(input);
  const m = id.match(/^(\d{2})(\d{6,7})([A-Z])(\d{2})$/);
  return m ? `${m[1]}-${m[2]} ${m[3]} ${m[4]}` : input;
}

// Our login service needs an email-style username behind the scenes. Customers never
// see it: we turn the ID number into one. This domain must NEVER change, or existing
// accounts can no longer log in. It is not the app's name, so renaming the app is safe.
export const LOGIN_DOMAIN = 'users.insurance-app.internal';

export function nationalIdToLoginEmail(input: string): string {
  return `id-${normalizeNationalId(input).toLowerCase()}@${LOGIN_DOMAIN}`;
}

// ---------- Phone ----------
// We need a mobile number that can receive SMS. Accepts "077 123 4567",
// "0771234567", "+263 77 123 4567" or "263771234567" and stores "+263771234567".

export function normalizeZimPhone(input: string): string | null {
  let digits = input.replace(/[^0-9]/g, '');
  if (digits.startsWith('263')) digits = digits.slice(3);
  else if (digits.startsWith('0')) digits = digits.slice(1);
  if (!/^7[1-9]\d{7}$/.test(digits)) return null;
  return `+263${digits}`;
}

/** "+263771234567" -> "+263 77 123 4567" */
export function formatZimPhone(e164: string): string {
  const m = e164.match(/^\+263(\d{2})(\d{3})(\d{4})$/);
  return m ? `+263 ${m[1]} ${m[2]} ${m[3]}` : e164;
}

// ---------- Password ----------

export const PASSWORD_RULE = 'At least 8 characters, with at least one letter and one number.';

export function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return 'Your password needs at least 8 characters.';
  if (!/[0-9]/.test(pw)) return 'Your password needs at least one number.';
  if (!/[A-Za-z]/.test(pw)) return 'Your password needs at least one letter.';
  if (pw.length > 72) return 'Your password is too long (72 characters at most).';
  return null;
}

// ---------- Number plate ----------
// Stored without spaces in capitals ("AEX4321"), shown with a space ("AEX 4321").

export function normalizePlate(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

export function isValidPlate(input: string): boolean {
  const p = normalizePlate(input);
  return /^[A-Z0-9]{2,10}$/.test(p) && /[A-Z]/.test(p) && /[0-9]/.test(p);
}

export function formatPlate(input: string): string {
  return normalizePlate(input).replace(/([A-Z])(?=[0-9])|([0-9])(?=[A-Z])/g, '$1$2 ');
}

// ---------- Dates ----------
// People type dates as DD/MM/YYYY. The database stores YYYY-MM-DD.

export function parseDayMonthYear(input: string): string | null {
  const m = input.trim().match(/^(\d{1,2})[\/\-. ](\d{1,2})[\/\-. ](\d{4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  if (year < 2000 || year > 2100) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** "2026-12-05" -> "05/12/2026" */
export function isoToDayMonthYear(iso: string | null | undefined): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-05" -> "5 Dec 2026" */
export function formatLongDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export type ValidityState = 'unknown' | 'valid' | 'soon' | 'expired';

/** Whether something that runs until `iso` is still valid on `today` (YYYY-MM-DD). Due soon = within 30 days. */
export function validityState(iso: string | null | undefined, today: string): ValidityState {
  if (!iso) return 'unknown';
  const days = Math.round((Date.parse(iso) - Date.parse(today)) / 86_400_000);
  if (days < 0) return 'expired';
  if (days <= 30) return 'soon';
  return 'valid';
}

export function todayIso(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
