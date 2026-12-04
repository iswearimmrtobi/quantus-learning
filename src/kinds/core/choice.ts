import { checkChoice } from '../../worksheet/answers';
import type { StationKindDef } from '../registry';

/** A6: one option is right, or with `multiple` several. */
export const choiceKind: StationKindDef<'choice', string[]> = {
  type: 'choice',
  code: 'A6',
  group: 'core',
  empty: () => [],
  ready: (_, chosen) => chosen.length > 0,
  check: (wanted, chosen) => checkChoice(wanted.options, chosen),
  rightAnswer: (wanted) => wanted.options.filter((o) => o.right).map((o) => o.id),
};
