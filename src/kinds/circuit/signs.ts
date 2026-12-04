import { CLIPS } from '../../clips';
import { checkSigns } from '../../worksheet/drawing';
import type { StationKindDef } from '../registry';
import { learnerOf, ruleOf } from './solve';

/** A8: the sign of each term of a rule in the learner's own arrows. */
export const signsKind: StationKindDef<'signs', Record<string, string>> = {
  type: 'signs',
  code: 'A8',
  group: 'circuit',
  empty: () => ({}),
  ready: (_, signs) => Object.keys(signs).length > 0,
  async check(wanted, signs, context) {
    const rule = ruleOf(wanted, await learnerOf(context));
    return rule ? checkSigns(rule.terms, signs) : { kind: 'waiting' };
  },
  solutionValue: async (wanted, _, context) => ruleOf(wanted, await learnerOf(context))?.latex ?? null,
  clips: () => [CLIPS.signs],
};
