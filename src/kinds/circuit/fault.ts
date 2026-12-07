import { CLIPS } from '../../clips';
import type { Drawing } from '../../worksheet/drawing';
import type { StationKindDef } from '../registry';
import { faultFits } from './solve';

/** A17: the faulty part, tapped on the figure. */
export const faultKind: StationKindDef<'fault', Drawing | string> = {
  type: 'fault',
  code: 'A17',
  group: 'circuit',
  onFigure: true,
  // The marks on the figure are the answer.
  empty: () => '',
  ready: (_, marks) => !!(marks as { tapped?: string }).tapped,
  async check(wanted, marks, context) {
    const tapped = (marks as Drawing).tapped;
    if (!tapped) return { kind: 'waiting' };
    return (await faultFits(tapped, wanted.readings, context.elements)) ? { kind: 'right' } : { kind: 'notFault' };
  },
  clips: () => [CLIPS.fault],
  rename: (wanted, to) => ({ ...wanted, part: to(wanted.part), readings: wanted.readings.map((r) => ({ ...r, part: to(r.part) })) }),
};
