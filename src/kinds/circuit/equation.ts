import { definitionsOf, rulesOf } from '../../worksheet/equations';
import type { EquationRules } from '../core/equation';
import { learnerOf } from './solve';

/**
 * A9 on a circuit: the junction and loop rules in the learner's own arrows and loops count, and a
 * part's voltage stands for what it is in their arrows (`U_{R1}` → `R_{1} I_{2}`).
 */
export const circuitRules: EquationRules = async (wanted, context) => {
  const learner = wanted.rules?.length ? await learnerOf(context) : null;
  const expected = wanted.rules?.length ? (learner ? rulesOf(wanted.rules, learner) : null) : [];
  if (expected === null || (wanted.rules?.length && !expected.length)) return null;
  const definitions = learner && context.drawing ? definitionsOf(learner, context.drawing, context.elements, context.solution) : {};
  return { expected, definitions };
};
