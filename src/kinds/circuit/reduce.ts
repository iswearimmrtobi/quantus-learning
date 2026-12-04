import { CLIPS } from '../../clips';
import { isReduced, networkOf, replay, type Reduction } from '../../worksheet/reduce';
import type { StationKindDef } from '../registry';
import { equivalentOf } from './solve';

/** A16: the resistor network seen from a source, reduced step by step. */
export const reduceKind: StationKindDef<'reduce', Reduction> = {
  type: 'reduce',
  code: 'A16',
  group: 'circuit',
  empty: () => ({ steps: [] }),
  ready: (_, reduction) => reduction.steps !== undefined && reduction.steps.length > 0,
  check(wanted, reduction, context) {
    const { network, error } = replay(networkOf(context.elements, wanted.source), reduction.steps);
    if (error) return { kind: 'step', ...error };
    return isReduced(network) ? { kind: 'right' } : { kind: 'notReduced' };
  },
  solutionValue: async (wanted, _, context) => (await equivalentOf(context.elements, wanted.source))?.latex ?? null,
  clips: () => [CLIPS.reduce],
  rename: (wanted, to) => ({ ...wanted, source: to(wanted.source) }),
};
