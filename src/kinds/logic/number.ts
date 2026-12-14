import type { NumberFormat } from '@sdk/checks';
import { baseN, failureOf } from '../../engine/logic';
import type { Verdict } from '../../worksheet/model';
import type { StationKindDef } from '../registry';

/** The digits as typed, spaces and the like left to Basis-N; a sign kept. */
const typed = (answer: string) => answer.trim();

/** `value` (decimal, with a sign) written in `format`, as Basis-N writes it. */
export const digitsOf = async (value: string, format: NumberFormat) => (await baseN({ kind: 'write', value, format })).digits;

/** The number of digits of `digits` without its sign, a prefix or spaces. */
const length = (digits: string) => digits.replace(/^[+-]/, '').replace(/^0[xbo]/i, '').replace(/_.*$/, '').replace(/[\s{}]/g, '').length;

/**
 * A26: the digits typed, read in the format by Basis-N. Right if they are the value; a word of a
 * fixed width must be written with all its digits, as the right answer has them.
 */
export const numberKind: StationKindDef<'number', string> = {
  type: 'number',
  code: 'A26',
  group: 'logic',
  empty: () => '',
  ready: (_, answer) => typed(answer) !== '',
  async check(check, answer): Promise<Verdict> {
    let read;
    try {
      read = await baseN({ kind: 'read', digits: typed(answer), format: check.format });
    } catch (failure) {
      return { kind: 'unreadable', reason: failureOf(failure) };
    }
    if (BigInt(read.value) !== BigInt(check.value)) return { kind: 'logic', key: 'number.value', values: { value: read.value }, wrong: ['number'] };
    const right = await digitsOf(check.value, check.format);
    if (check.format.width && length(answer) !== length(right)) return { kind: 'logic', key: 'number.width', values: { n: String(length(right)) }, wrong: ['number'] };
    return { kind: 'right' };
  },
  rightAnswer: (check) => digitsOf(check.value, check.format),
};
