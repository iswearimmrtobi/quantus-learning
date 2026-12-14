import { baseN } from '../../engine/logic';
import type { Check } from '../../worksheet/model';
import type { StationKindDef } from '../registry';
import { cellsVerdict } from './common';

type BitRow = Check<'bitRow'>;

/**
 * The cells asked, by key: `carry:k` the carry (borrow) into column k (0 the most significant;
 * none into the lowest), `result:k` the result's bit k, `c` and `v` the flags.
 */
export function askedCells(check: BitRow): string[] {
  const keys: string[] = [];
  if (check.asked.includes('carries')) for (let k = 0; k < check.width - 1; k++) keys.push(`carry:${k}`);
  if (check.asked.includes('result')) for (let k = 0; k < check.width; k++) keys.push(`result:${k}`);
  if (check.asked.includes('flags')) keys.push('c', ...(check.representation === 'twosComplement' ? ['v'] : []));
  return keys;
}

/** Every cell as Basis-N works the sum or difference out, column by column. */
export async function rightCells(check: BitRow): Promise<Record<string, string>> {
  const result = await baseN({ kind: 'arithmetic', a: check.a, b: check.b, operation: check.operation, format: { base: 2, width: check.width, representation: check.representation } });
  const cells: Record<string, string> = { c: result.carry ? '1' : '0', v: result.overflow ? '1' : '0' };
  const carries = result.carries ?? '';
  for (let k = 0; k < check.width - 1; k++) cells[`carry:${k}`] = carries[k] ?? '0';
  const bits = result.bits.padStart(check.width, '0').slice(-check.width);
  for (let k = 0; k < check.width; k++) cells[`result:${k}`] = bits[k];
  return cells;
}

/** A35: the carries (borrows), the result bits and the flags c and v of a written sum or difference. */
export const bitRowKind: StationKindDef<'bitRow', Record<string, string>> = {
  type: 'bitRow',
  code: 'A35',
  group: 'logic',
  empty: () => ({}),
  ready: (check, cells) => askedCells(check).every((key) => !!cells[key]),
  async check(check, cells) {
    const right = await rightCells(check);
    return cellsVerdict(askedCells(check).filter((key) => cells[key] !== right[key]));
  },
  async rightAnswer(check) {
    const right = await rightCells(check);
    return Object.fromEntries(askedCells(check).map((key) => [key, right[key]]));
  },
};
