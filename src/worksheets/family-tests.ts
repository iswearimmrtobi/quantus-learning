import { expect } from 'vitest';
import { api, type CircuitValue, type Kirchhoff } from '@quantus/api';
import { toKirchhoffRequest, type EditorElement } from '@quantus/circuit/model';
import { Random } from '../generate/random';
import { withRightModels } from '../worksheet/answers';
import type { Worksheet, WorksheetGenerator } from '../worksheet/model';
import { layOut, slotsOf } from '../worksheet/state';

/** What the generator tests of a family share; for the tests only. */

/** The worksheet a seed draws in a variant, with its circuit as solved once every model is right. */
export async function drawnAndSolved(generator: WorksheetGenerator, seed: string, given: string) {
  const worksheet = generator.make(new Random(seed), given);
  const elements = withRightModels(worksheet);
  const solution = await api.solveKirchhoff(toKirchhoffRequest(elements));
  expect(solution.error, seed).toBeFalsy();
  return { worksheet, elements, solution };
}

/**
 * Every value the text gives (the A5 station `given`) is the value of the quantity it stands for,
 * as the engine solves the circuit: the text and the figure tell the same task.
 */
export async function expectGivenValuesOfCircuit(
  worksheet: Worksheet,
  elements: EditorElement[],
  solution: Kirchhoff,
  quantityOf: (symbol: string, solution: Kirchhoff, elements: EditorElement[]) => Promise<CircuitValue | null> | CircuitValue | null,
) {
  const station = worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === 'given');
  if (station?.check.type !== 'assign') throw new Error('No A5 station "given".');
  for (const item of station.check.items) {
    const value = await quantityOf(item.answers[0], solution, elements);
    const text = typeof item.value === 'string' ? item.value : item.value.en;
    expect(value?.result, `${text} as ${item.answers[0]}`).toBeTruthy();
    const ratio = await api.evaluate(`\\frac{${text}}{${value!.result}}`);
    expect(Number(ratio.value), `${text} as ${item.answers[0]}`).toBeCloseTo(1, 9);
  }
}

/** The phone check: every station is offered on a phone, none replaced or skipped. */
export function expectAllOnPhone(worksheet: Worksheet) {
  expect(slotsOf(layOut(worksheet, 'phone')).every((slot) => slot.station !== null)).toBe(true);
}

/** The magnitude of a value, in its unit without prefix. */
export async function magnitude(value: CircuitValue | null, unit: string): Promise<number> {
  const plain = await api.evaluate(`\\frac{${value!.result}}{1\\,\\mathrm{${unit}}}`);
  return Math.abs(Number(plain.value));
}
