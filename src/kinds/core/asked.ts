import { CLIPS } from '../../clips';
import { judgeAsked } from '../../worksheet/lines';
import type { StationKindDef } from '../registry';
import { lines } from './given';

/** A28: the quantities asked, a line with a name each; from level 2. */
export const askedKind: StationKindDef<'asked', string[]> = {
  type: 'asked',
  code: 'A28',
  group: 'core',
  fromLevel: 2,
  ...lines,
  check: (wanted, typed) => judgeAsked(wanted.quantities, typed),
  rightAnswer: (wanted) => wanted.quantities.map((q) => (q.names ?? [q.symbol])[0]),
  solutionValue: (wanted) => wanted.quantities.map((q) => `${q.symbol} = ?`).join(',\\quad '),
  clips: () => [CLIPS.asked],
};
