import { BALANCE_KIND, EQUATION, TABLE, VALUES } from './kinds/index';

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
export const checkBalance = (answer: Record<string, string>, context: import('./kinds/context').Context) => BALANCE_KIND.checkBalance(answer, context);
