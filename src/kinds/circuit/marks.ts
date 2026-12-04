import { CLIPS } from '../../clips';
import { checkArrows, checkJunctions, checkLoops, type Drawing } from '../../worksheet/drawing';
import type { Verdict } from '../../worksheet/model';
import type { Context } from '../context';
import type { StationKindDef } from '../registry';
import { learnerOf } from './solve';

/**
 * The marks drawn on the figure (A2, A3, A4): they are the answer, checked in the circuit solved
 * with them. What the editor draws by itself is not asked for.
 */

/** The marks on the figure and the rules in them, or waiting while they are not there. */
async function withMarks(context: Context, judge: (drawing: Drawing, learner: NonNullable<Awaited<ReturnType<typeof learnerOf>>>) => Verdict): Promise<Verdict> {
  const drawing = context.drawing;
  const learner = await learnerOf(context);
  if (!drawing || !learner) return { kind: 'waiting' };
  return judge(drawing, learner);
}

const onFigure = { onFigure: true, empty: () => '', ready: () => true } as const;

/** A2: arrows drawn on the figure; only the kind of arrow the editor does not draw. */
export const arrowsKind: StationKindDef<'arrows', Drawing | string> = {
  type: 'arrows',
  code: 'A2',
  group: 'circuit',
  ...onFigure,
  check: (wanted, _, context) => withMarks(context, (drawing, learner) => checkArrows(wanted, drawing, learner, context.elements)),
  clips: (wanted) => [...(wanted.currents ? [CLIPS['current-arrows']] : []), ...(wanted.voltages ? [CLIPS['voltage-arrows']] : [])],
  forLevel(station, wanted, { view: { aids } }) {
    const currents = wanted.currents && !aids.currentArrows;
    const voltages = wanted.voltages && !aids.voltageArrows;
    return currents || voltages ? { ...station, check: { ...wanted, currents, voltages } } : null;
  },
  rename: (wanted, to) => (wanted.given ? { ...wanted, given: wanted.given.map((g) => ({ ...g, id: to(g.id) })) } : wanted),
};

/** A3: the junctions marked on the figure; gone where the editor draws them. */
export const junctionsKind: StationKindDef<'junctions', Drawing | string> = {
  type: 'junctions',
  code: 'A3',
  group: 'circuit',
  ...onFigure,
  check: (_, __, context) => withMarks(context, (drawing, learner) => checkJunctions(drawing.junctions, learner)),
  clips: () => [CLIPS.junctions],
  forLevel: (station, _, { view: { aids } }) => (aids.junctions ? null : station),
};

/** A4: loops drawn in the meshes of the figure; gone where the editor draws them. */
export const loopsKind: StationKindDef<'loops', Drawing | string> = {
  type: 'loops',
  code: 'A4',
  group: 'circuit',
  ...onFigure,
  check: (_, __, context) => withMarks(context, (drawing, learner) => checkLoops(drawing.loops, learner)),
  clips: () => [CLIPS.loops],
  forLevel: (station, _, { view: { aids } }) => (aids.loops ? null : station),
};
