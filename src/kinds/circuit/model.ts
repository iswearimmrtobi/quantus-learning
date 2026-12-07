import { checkModel } from '../../worksheet/answers';
import type { StationKindDef } from '../registry';

/** A1: the model chosen for a placeholder frame; where the learner draws the circuit, the drawing answers it. */
export const modelKind: StationKindDef<'model', string> = {
  type: 'model',
  code: 'A1',
  group: 'circuit',
  empty: () => '',
  ready: (_, chosen) => typeof chosen === 'string' && chosen.trim() !== '',
  check: (wanted, chosen) => checkModel(wanted.options, chosen),
  rightAnswer: (wanted) => wanted.options.find((o) => o.right)?.id ?? null,
  forLevel: (station, _, { drawing }) => (drawing ? null : station),
};
