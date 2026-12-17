import type { NumberFormat, Representation } from '@sdk/checks';
import { columns, inBase, wordBits } from '@sdk/bits';
import type { Data } from '../format/lesson';
import { chosen, valueAt, type Drawn, type ValueForm } from './draw-values';
import { evaluate } from './expression';
import { number, word, type Value } from './values';

/**
 * Numbers in bits (spec/lesson.md § Numbers in bits): a number's digits in a base, its word in a
 * representation, two words added or subtracted column by column, the repeated division; and the
 * formats a station checks them in.
 */

/** Digits in a base: a word of bits, a number in hex. Expressions read the number they stand for. */
export interface DigitsValue {
  kind: 'digits';
  digits: string;
  base: number;
  /** The number they stand for. */
  value: number;
  /** What else a text or a station reads of them: `expansion`, a sum of powers. */
  fields?: Record<string, Value>;
}

/** The representations as written (`twos-complement`) as the engine names them. */
const REPRESENTATIONS: Record<string, Representation> = {
  unsigned: 'unsigned',
  'sign-magnitude': 'signMagnitude',
  'ones-complement': 'onesComplement',
  'twos-complement': 'twosComplement',
  gray: 'gray',
  bcd: 'bcd',
};

/** A representation as written. */
export const representationOf = (x: unknown): Representation => REPRESENTATIONS[String(x ?? 'unsigned')] ?? (String(x) as Representation);

/** A whole number a field gives: a number, a value, an expression; digits as the number they stand for. */
export function intOf(field: unknown, drawn: Drawn): number {
  const resolved = chosen(field, drawn);
  if (typeof resolved === 'string') {
    const named = valueAt(drawn, resolved);
    if (named?.kind === 'digits') return named.value;
  }
  const value = evaluate(resolved as string | number, drawn.values);
  if (value.kind !== 'number' || !Number.isInteger(value.value)) throw new Error(`${String(field)} is no whole number`);
  return value.value;
}

/** The bits of a field: a digits value's own, else the number's word. */
function bitsOf(field: unknown, drawn: Drawn, width: number, representation: Representation): string {
  const named = typeof field === 'string' ? valueAt(drawn, field) : undefined;
  if (named?.kind === 'digits' && named.base === 2) return named.digits.padStart(width, '0');
  return wordBits(intOf(field, drawn), width, representation);
}

/** Digits as a value. */
export const digitsValue = (digits: string, base: number, value: number, fields?: Record<string, Value>): DigitsValue => ({ kind: 'digits', digits, base, value, ...(fields ? { fields } : {}) });

/** A number's expansion in its base: `1 \cdot 2^{3} + 0 \cdot 2^{2} + …`. */
const expansion = (digits: string, base: number) =>
  [...digits].map((d, k) => `${parseInt(d, 36)} \\cdot ${base}^{${digits.length - 1 - k}}`).join(' + ');

export const BIT_FORMS: Record<string, ValueForm> = {
  'in-base': (spec, drawn) => {
    const n = intOf(spec['in-base'], drawn);
    const base = spec.base === undefined ? 2 : intOf(spec.base, drawn);
    const digits = inBase(n, base, spec.places === undefined ? 1 : intOf(spec.places, drawn));
    return digitsValue(digits, base, n, { expansion: word(expansion(digits, base)) });
  },
  word: (spec, drawn) => {
    const n = intOf(spec.word, drawn);
    const width = intOf(spec.width ?? 8, drawn);
    const bits = wordBits(n, width, representationOf(chosen(spec.representation, drawn)));
    return digitsValue(bits, 2, n);
  },
  columns: (spec, drawn) => {
    const [a, b] = (chosen(spec.columns, drawn) as unknown[]).map(String);
    const width = intOf(spec.width ?? 8, drawn);
    const operation = (chosen(spec.operation, drawn) ?? 'add') as 'add' | 'subtract';
    const representation = representationOf(chosen(spec.representation, drawn) ?? 'twos-complement');
    const done = columns(bitsOf(a, drawn, width, representation), bitsOf(b, drawn, width, representation), operation, width);
    const asNumber = (bits: string) => parseInt(bits, 2);
    return {
      kind: 'record',
      fields: {
        carries: digitsValue(done.carries, 2, asNumber(done.carries)),
        result: digitsValue(done.result, 2, asNumber(done.result)),
        c: number(done.c ? 1 : 0),
        v: number(done.v ? 1 : 0),
      },
    };
  },
  'division-steps': (spec, drawn) => {
    const base = spec.base === undefined ? 2 : intOf(spec.base, drawn);
    const steps: Value[] = [];
    for (let n = intOf(spec['division-steps'], drawn); n > 0; n = Math.floor(n / base))
      steps.push({ kind: 'record', fields: { n: number(n), quotient: number(Math.floor(n / base)), rest: number(n % base) } });
    return { kind: 'list', items: steps };
  },
};

/** A number format as a station writes it: `{ base, width, representation }`. */
export function formatOf(spec: unknown, drawn: Drawn): NumberFormat {
  const f = (spec ?? {}) as Data;
  return {
    base: f.base === undefined ? 2 : intOf(f.base, drawn),
    ...(f.width !== undefined ? { width: intOf(f.width, drawn) } : {}),
    representation: representationOf(chosen(f.representation, drawn)),
  };
}

/** Digits as a text writes them: hex in upright letters, the base as an index; grouped by `group`. */
export function digitsTex(value: DigitsValue, group?: number): string {
  let digits = value.digits;
  if (group) digits = digits.replace(new RegExp(`(?=(?:.{${group}})+$)`, 'g'), '\\ ').replace(/^\\ /, '');
  const shown = /[A-Z]/.test(digits) ? `\\mathrm{${digits}}` : digits;
  return value.base === 10 ? shown : `${shown}_{${value.base}}`;
}

/** Nine bits as permissions: `rwxr-x---`. */
export const rwx = (digits: string) => [...digits.padStart(9, '0')].map((bit, k) => (bit === '1' ? 'rwx'[k % 3] : '-')).join('');
