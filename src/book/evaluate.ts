import { invoke } from '../engine/tauri-core';
import { parseRange } from '../format/ranges';

/**
 * The book's figures worked out by the engine: expressions of the lessons' dialect (`r * x`) at
 * the values of a block's params.
 */

/** A block's params: `{ range, value, unit, slider }` by name. */
export type Params = Record<string, { range?: string; value: number; unit?: string; slider?: boolean }>;

/** The values of the params as written. */
export const paramValues = (params: Params | undefined): Record<string, number> => Object.fromEntries(Object.entries(params ?? {}).map(([name, p]) => [name, p.value]));

/** The bounds of a range as written (`0..2`, `10..100k`). */
export function bounds(range: string | undefined, fallback: [number, number]): [number, number] {
  if (!range) return fallback;
  const parsed = parseRange(range);
  return [parsed.from, parsed.to];
}

/** What `expression` comes to at `values`: a number, NaN where it has none (a division by zero, a word). */
export async function evaluate(expression: string | number, values: Record<string, number>): Promise<number> {
  if (typeof expression === 'number') return expression;
  try {
    const answer = await invoke<{ value?: { kind: string; number?: string } }>('expression', { request: { expression, values } });
    return answer.value?.kind === 'number' ? Number(answer.value.number) : NaN;
  } catch {
    return NaN;
  }
}

/** `count` values from `from` to `to`, evenly spaced. */
export const samples = (from: number, to: number, count: number) => Array.from({ length: count }, (_, k) => from + ((to - from) * k) / (count - 1));
