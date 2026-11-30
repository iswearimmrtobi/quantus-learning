import { api, ApiError, type Kirchhoff } from '@quantus/api';
import type { ValueCheck } from './worksheet/model';

export type Verdict = { kind: 'right' | 'wrong' | 'unit' | 'waiting' } | { kind: 'unreadable'; reason: string };

/** The engine's value (LaTeX) of what `wanted` asks for, if the circuit is solved. */
export const expectedValue = (wanted: ValueCheck, solution: Kirchhoff | null): string | null =>
  solution?.elements.find((e) => e.id === wanted.part)?.[wanted.quantity].result ?? null;

/**
 * The engine's value of what `wanted` asks for as the solution shows it: four significant digits,
 * with the decimal comma in German, LaTeX.
 */
export function roundedValue(wanted: ValueCheck, solution: Kirchhoff | null, language: string): string | null {
  const value = solution?.elements.find((e) => e.id === wanted.part)?.[wanted.quantity];
  if (!value?.value || !value.unit) return value?.result ?? null;
  const number = Number(Number(value.value).toPrecision(4)).toLocaleString(language === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: 6 });
  return `${number.replace(',', '{,}')}\\,\\mathrm{${value.unit}}`;
}

/**
 * Checks `answer` (LaTeX, with a unit) against the engine's value for the station. Quantus divides
 * the two: a right answer leaves a plain number close to 1, whatever prefixes the units carry.
 */
export async function check(answer: string, wanted: ValueCheck, solution: Kirchhoff | null): Promise<Verdict> {
  // `0,05` is a decimal comma, as learners type it; Quantus writes that `0{,}05`.
  answer = answer.trim().replace(/(\d),(\d)/g, '$1{,}$2');
  const expected = expectedValue(wanted, solution);
  if (!expected) return { kind: 'waiting' };
  try {
    await api.evaluate(answer);
  } catch (error) {
    return { kind: 'unreadable', reason: error instanceof ApiError ? error.message : String(error) };
  }
  // Signs depend on the chosen reference direction, so only the magnitude counts.
  const ratio = await api.evaluate(`\\left|\\frac{${answer}}{${expected}}\\right|`);
  // A plain number has the dimension `one`; anything else is the wrong quantity.
  if (ratio.dimension !== 'one') return { kind: 'unit' };
  return Math.abs(Number(ratio.value) - 1) <= (wanted.tolerance ?? 0.01) ? { kind: 'right' } : { kind: 'wrong' };
}
