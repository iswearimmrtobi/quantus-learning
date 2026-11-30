import { api, ApiError, type Kirchhoff } from '@quantus/api';
import type { Task } from './lessons';

export type Verdict = { kind: 'right' | 'wrong' | 'unit' | 'waiting' } | { kind: 'unreadable'; reason: string };

/**
 * Checks `answer` (LaTeX, with a unit) against the engine's value for the task. Quantus divides
 * the two: a right answer leaves a plain number close to 1, whatever prefixes the units carry.
 */
export async function check(answer: string, task: Task, solution: Kirchhoff | null): Promise<Verdict> {
  // `0,05` is a decimal comma, as learners type it; Quantus writes that `0{,}05`.
  answer = answer.trim().replace(/(\d),(\d)/g, '$1{,}$2');
  const expected = solution?.elements.find((e) => e.id === task.part)?.[task.quantity];
  if (!expected?.result) return { kind: 'waiting' };
  try {
    await api.evaluate(answer);
  } catch (error) {
    return { kind: 'unreadable', reason: error instanceof ApiError ? error.message : String(error) };
  }
  // Signs depend on the chosen reference direction, so only the magnitude counts.
  const ratio = await api.evaluate(`\\left|\\frac{${answer}}{${expected.result}}\\right|`);
  // A plain number has the dimension `one`; anything else is the wrong quantity.
  if (ratio.dimension !== 'one') return { kind: 'unit' };
  return Math.abs(Number(ratio.value) - 1) <= (task.tolerance ?? 0.01) ? { kind: 'right' } : { kind: 'wrong' };
}
