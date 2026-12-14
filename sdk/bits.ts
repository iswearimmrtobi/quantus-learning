/**
 * Numbers in a base, word width and representation, as Basis-N writes them, without the engine
 * (a lesson's `make` runs before it is there): for the texts of the tasks and their values. The
 * engine checks every answer.
 */
import type { NumberFormat, Representation } from '@sdk/checks';

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** `value` (not negative) in `base`, upper case, at least `places` digits. */
export function inBase(value: bigint | number, base: number, places = 1): string {
  let n = BigInt(value);
  if (n < 0n) throw new Error('A negative number has no digits without a representation.');
  const b = BigInt(base);
  let digits = '';
  do {
    digits = DIGITS[Number(n % b)] + digits;
    n /= b;
  } while (n > 0n);
  return digits.padStart(places, '0');
}

/** The value of `digits` in `base`. */
export function fromBase(digits: string, base: number): bigint {
  let n = 0n;
  for (const c of digits.toUpperCase()) {
    const d = DIGITS.indexOf(c);
    if (d < 0 || d >= base) throw new Error(`${c} is no digit of base ${base}`);
    n = n * BigInt(base) + BigInt(d);
  }
  return n;
}

/** The smallest and largest number of a word of `width` bits in `representation`. */
export function range(width: number, representation: Representation): [bigint, bigint] {
  const w = BigInt(width);
  switch (representation) {
    case 'unsigned':
    case 'gray':
      return [0n, (1n << w) - 1n];
    case 'bcd':
      return [0n, 10n ** BigInt(Math.floor(width / 4)) - 1n];
    case 'twosComplement':
      return [-(1n << (w - 1n)), (1n << (w - 1n)) - 1n];
    case 'signMagnitude':
    case 'onesComplement':
      return [-((1n << (w - 1n)) - 1n), (1n << (w - 1n)) - 1n];
  }
}

/** The bits of `value` in a word of `width` bits in `representation`, most significant first. */
export function wordBits(value: bigint | number, width: number, representation: Representation): string {
  const n = BigInt(value);
  const [low, high] = range(width, representation);
  if (n < low || n > high) throw new Error(`${n} does not fit ${width} bits ${representation}`);
  const w = BigInt(width);
  const magnitude = n < 0n ? -n : n;
  switch (representation) {
    case 'unsigned':
      return inBase(n, 2, width);
    case 'gray':
      return inBase(n ^ (n >> 1n), 2, width);
    case 'bcd':
      return [...n.toString().padStart(Math.floor(width / 4), '0')].map((d) => inBase(Number(d), 2, 4)).join('');
    case 'signMagnitude':
      return (n < 0n ? '1' : '0') + inBase(magnitude, 2, width - 1);
    case 'onesComplement':
      return inBase(n < 0n ? ((1n << w) - 1n) ^ magnitude : n, 2, width);
    case 'twosComplement':
      return inBase(n < 0n ? (1n << w) + n : n, 2, width);
  }
}

/** The value a word's bits stand for in `representation`. */
export function bitsValue(bits: string, representation: Representation): bigint {
  const width = bits.length;
  const raw = fromBase(bits, 2);
  const w = BigInt(width);
  const top = bits[0] === '1';
  switch (representation) {
    case 'unsigned':
      return raw;
    case 'gray': {
      let n = 0n;
      for (let shift = raw; shift > 0n; shift >>= 1n) n ^= shift;
      return n;
    }
    case 'bcd':
      return BigInt(Array.from({ length: width / 4 }, (_, k) => Number(fromBase(bits.slice(4 * k, 4 * k + 4), 2))).join('') || '0');
    case 'signMagnitude':
      return top ? -fromBase(bits.slice(1), 2) : raw;
    case 'onesComplement':
      return top ? -(((1n << w) - 1n) ^ raw) : raw;
    case 'twosComplement':
      return top ? raw - (1n << w) : raw;
  }
}

/**
 * `value` written in `format`, as Basis-N writes it: a word's bits read in the base (all its
 * places: 8 bits are 2 hex digits); a signed word in base 10 is the number with its sign; a
 * number without a width just its digits.
 */
export function writeNumber(value: bigint | number, format: NumberFormat): string {
  const n = BigInt(value);
  if (!format.width) {
    if (format.representation !== 'unsigned' || n < 0n) throw new Error('Only an unsigned number goes without a width.');
    return inBase(n, format.base);
  }
  if (format.base === 10) return n.toString();
  const bits = wordBits(n, format.width, format.representation);
  const places = Math.ceil(format.width / Math.log2(format.base));
  return inBase(fromBase(bits, 2), format.base, Number.isInteger(Math.log2(format.base)) ? places : 1);
}

/** The digits written with the base as an index: `(1F)_{16}`; decimal plain. */
export const withBase = (digits: string, base: number) => (base === 10 ? digits : `${digits}_{${base}}`);

/**
 * `a` plus or minus `b` (both words of `width` bits) column by column: the carry (borrow) into
 * each column, most significant first (into the lowest none: 0), the result's bits, c (the carry
 * or borrow out of the top) and v (two's complement overflow).
 */
export function columns(a: string, b: string, operation: 'add' | 'subtract', width: number): { carries: string; result: string; c: boolean; v: boolean } {
  const x = a.padStart(width, '0');
  const y = b.padStart(width, '0');
  const into: number[] = Array(width).fill(0);
  let carry = 0;
  let result = '';
  for (let k = width - 1; k >= 0; k--) {
    into[k] = carry;
    const p = Number(x[k]);
    const q = Number(y[k]);
    if (operation === 'add') {
      const s = p + q + carry;
      result = String(s % 2) + result;
      carry = s >= 2 ? 1 : 0;
    } else {
      const d = p - q - carry;
      result = String((d + 2) % 2) + result;
      carry = d < 0 ? 1 : 0;
    }
  }
  const sa = x[0] === '1';
  const sb = (operation === 'add' ? y[0] : y[0] === '1' ? '0' : '1') === '1';
  const sr = result[0] === '1';
  const v = sa === sb && sr !== sa;
  return { carries: into.join(''), result, c: carry === 1, v };
}
