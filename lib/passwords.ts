import { randomInt } from 'node:crypto';

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';

/** Readable default password like "Kx7m-4821" (no 0/O/1/l confusion). */
export function generatePassword(): string {
  const pick = (s: string) => s[randomInt(s.length)];
  const word = pick(UPPER) + pick(LOWER) + pick(DIGITS) + pick(LOWER);
  let num = '';
  for (let i = 0; i < 4; i++) num += pick(DIGITS);
  return `${word}-${num}`;
}
