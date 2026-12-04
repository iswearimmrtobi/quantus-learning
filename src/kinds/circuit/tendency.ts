import { CLIPS } from '../../clips';
import { checkItems } from '../../worksheet/answers';
import type { Tendency } from '../../worksheet/model';
import type { StationKindDef } from '../registry';
import { tendencies } from './solve';

const ARROWS: Record<Tendency, string> = { up: '\\uparrow', down: '\\downarrow', same: '{=}' };

/** A7: whether each quantity rises, falls or stays when the circuit changes so. */
export const tendencyKind: StationKindDef<'tendency', Record<string, string>> = {
  type: 'tendency',
  code: 'A7',
  group: 'circuit',
  empty: () => ({}),
  ready: (wanted, chosen) => wanted.quantities.every((q) => chosen[q.id]),
  async check(wanted, chosen, context) {
    const right = await tendencies(wanted, context);
    return right ? checkItems(right, chosen) : { kind: 'waiting' };
  },
  rightAnswer: async (wanted, context) => (await tendencies(wanted, context)) ?? null,
  async solutionValue(wanted, _, context) {
    const right = await tendencies(wanted, context);
    return right && wanted.quantities.map((q) => `${q.symbol}\\,${ARROWS[right[q.id]]}`).join(',\\quad ');
  },
  clips: () => [CLIPS.tendency],
  rename: (wanted, to) => ({ ...wanted, changes: wanted.changes.map((c) => ({ ...c, part: to(c.part) })), quantities: wanted.quantities.map((q) => ({ ...q, part: to(q.part) })) }),
};
