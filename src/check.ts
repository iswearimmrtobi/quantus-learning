import { api } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { circuitOf } from '@sdk/model';
import type { Context } from './kinds/context';
import { BALANCE_KIND, EQUATION, TABLE, VALUES } from './kinds/index';
import { withRightModels } from './worksheet/answers';
import type { Worksheet } from './worksheet/model';
import type { Slot } from './worksheet/state';

/**
 * Checking answers: a station's by its kind (src/kinds), and the helpers the kinds share, for the
 * pages and the tests.
 */
export type { Context } from './kinds/context';
export { checkStation, rightAnswer, solutionValue } from './kinds/index';
export { euros, leadingNumber, normalized, rounded, typedValue } from './kinds/core/numbers';
export { checkGiven } from './kinds/core/given';
export { curveAt } from './kinds/core/sketch';
export { checkBuild } from './kinds/circuit/build';
export { checkDrawing, fieldProblem } from './kinds/circuit/draw';
export { balancesOf, bridged, changed, equivalentOf, faultFits, faultsOf, learnerOf, meets, ruleOf, solveChanged, sourceOf, tendencies, valueOf } from './kinds/circuit/solve';

/** What a value check asks for, as the engine has it: a LaTeX result, and the number and unit if known. */
export const expectedOf = VALUES.expectedOf;
/** A value with its unit checked against what a value check asks for (`ValueChecker.check`). */
export const check = VALUES.check;
/** A9: the equation typed, checked by the engine. */
export const checkEquation = EQUATION.check;
/** A12: every cell checked as a value with its unit. */
export const checkTable = TABLE.checkTable;
/** A13: the power given and taken. */
export const checkBalance = (answer: Record<string, string>, context: Context) => BALANCE_KIND.checkBalance(answer, context);

/**
 * The context a sheet's stations are checked in with every answer right: its circuit with the right
 * models, solved (none without a figure), and the value stations among `slots` as the others.
 */
export async function rightContext(worksheet: Worksheet, slots: Slot[]): Promise<Context> {
  const elements = circuitOf(worksheet) ? withRightModels(worksheet) : [];
  const solution = elements.length ? await api.solveKirchhoff(toKirchhoffRequest(elements)) : null;
  const others = slots.flatMap((slot) => (slot.station?.check.type === 'value' ? [{ title: slot.station.title, check: slot.station.check }] : []));
  return { elements, solution, others };
}
