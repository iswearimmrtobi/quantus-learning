import { CLIPS } from '../../clips';
import type { OwnAnswer } from '../../worksheet/model';
import type { StationKindDef } from '../registry';
import { rounded } from './numbers';
import type { ValueChecker } from './value';

/** A11: any quantity of any part, as the learner chooses; optional, and checked again and again. */
export const ownKind = (values: ValueChecker): StationKindDef<'own', OwnAnswer> => ({
  type: 'own',
  code: 'A11',
  group: 'core',
  optional: true,
  empty: () => ({ part: '', quantity: 'current', value: '' }),
  ready: (_, own) => own.part !== '' && own.value.trim() !== '',
  // A quantity of the learner's own choosing is not another station's.
  check: (_, own, context) => values.check(own.value, { part: own.part, quantity: own.quantity }, { ...context, others: [] }),
  solutionValue: async (_, own, context, language) => (own?.part ? rounded(await values.expectedOf({ part: own.part, quantity: own.quantity }, context), language) : null),
  clips: () => [CLIPS.own],
});
