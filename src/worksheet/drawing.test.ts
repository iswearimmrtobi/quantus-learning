import { beforeAll, describe, expect, it } from 'vitest';
import { api, type LearnerResult } from '@quantus/api';
import { terminals, toKirchhoffRequest, type Point } from '@quantus/circuit/model';
import { centreOf } from '@quantus/schematic/loops';
import { facesOf } from '@quantus/schematic/taps';
import { ladder, part, series } from '@sdk/circuit';
import { loadEngineForTests } from '../test/engine';
import {
  checkArrows,
  checkJunctions,
  checkLoops,
  checkSigns,
  checkUnasked,
  cycleArrow,
  cycleLoop,
  cycleSpan,
  EMPTY_DRAWING,
  effectiveDrawing,
  engineDrawing,
  fittingVoltages,
  shownMarks,
  toggleJunction,
  toLearnerRequest,
  unaskedDrawing,
  type Drawing,
} from './drawing';

beforeAll(loadEngineForTests);

/** 12 V with R1 = 1 kΩ on the left, R3 = 2 kΩ in the middle, 9 V with R2 = 2 kΩ on the right; plus at the top. */
const { elements } = ladder([
  series([part({ id: 'V1', kind: 'voltageSource', u: '12V' }), part({ id: 'R1', kind: 'resistor', r: '1k\\Omega' })]),
  part({ id: 'R3', kind: 'resistor', r: '2k\\Omega' }),
  series([part({ id: 'V2', kind: 'voltageSource', u: '9V' }), part({ id: 'R2', kind: 'resistor', r: '2k\\Omega' })]),
]);
const faces = facesOf(elements, (e) => Object.values(terminals(e)) as Point[]);

async function learnerOf(drawing: Drawing): Promise<LearnerResult> {
  const solved = await api.solveKirchhoff({ ...toKirchhoffRequest(elements), learner: toLearnerRequest(drawing, elements) });
  return solved.learner!;
}

/** Down through every part: the real current runs up through R1, down through R3 and R2. */
const down: Drawing = {
  ...EMPTY_DRAWING,
  currents: [
    { id: 'R1', forward: true },
    { id: 'R3', forward: true },
    { id: 'W2', forward: true },
  ],
};

describe('taps', () => {
  it('cycle an arrow through both directions and off', () => {
    let arrows = cycleArrow([], 'R1');
    expect(arrows).toEqual([{ id: 'R1', forward: true }]);
    arrows = cycleArrow(arrows, 'R1');
    expect(arrows).toEqual([{ id: 'R1', forward: false }]);
    expect(cycleArrow(arrows, 'R1')).toEqual([]);
  });

  it('cycle a loop clockwise, the other way and off', () => {
    let loops = cycleLoop([], faces[0]);
    expect(loops[0].clockwise).toBe(true);
    loops = cycleLoop(loops, faces[0]);
    expect(loops[0].clockwise).toBe(false);
    expect(cycleLoop(loops, faces[0])).toEqual([]);
    expect(centreOf([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 10 }, { x: 0, y: 10 }])).toEqual({ x: 10, y: 5 });
  });

  it('cycle a voltage between two points, and toggle a junction', () => {
    const [a, b] = [{ x: 0, y: 0 }, { x: 0, y: 40 }];
    let spans = cycleSpan([], a, b, 'U_{a}');
    spans = cycleSpan(spans, a, b, 'U_{a}');
    expect(spans).toEqual([{ from: b, to: a, name: 'U_{a}' }]);
    expect(cycleSpan(spans, a, b, 'U_{a}')).toEqual([]);
    expect(toggleJunction(toggleJunction([], a), a)).toEqual([]);
  });
});

describe('A2 arrows', () => {
  const asked = { currents: true, voltages: true, system: 'consumer' as const };

  it('are right with a current arrow on each branch and the voltage arrows that fit', async () => {
    const learner = await learnerOf(down);
    const voltages = fittingVoltages(learner.branches.flatMap((b) => b.members), elements, 'consumer');
    const drawing = { ...down, voltages };
    expect(checkArrows(asked, drawing, await learnerOf(drawing), elements)).toEqual({ kind: 'right' });
    // Down through a resistor with the current, from plus to minus at a source.
    expect(voltages.find((v) => v.id === 'R1')?.forward).toBe(true);
    expect(voltages.find((v) => v.id === 'V1')?.forward).toBe(false);
    // In the generator system every voltage arrow turns.
    const generator = { ...drawing, voltages: fittingVoltages(learner.branches.flatMap((b) => b.members), elements, 'generator') };
    expect(checkArrows({ ...asked, system: 'generator' }, generator, await learnerOf(generator), elements)).toEqual({ kind: 'right' });
  });

  it('name what is missing, against each other or against the system', async () => {
    const drawing: Drawing = { ...down, currents: [...down.currents.slice(0, 2), { id: 'V1', forward: false }], voltages: [{ id: 'R1', forward: false }] };
    const verdict = checkArrows(asked, drawing, await learnerOf(drawing), elements);
    expect(verdict.kind === 'marks' && verdict.problems.map((p) => p.key)).toEqual(['conflict', 'missingCurrent', 'system', 'missingVoltage']);
    expect(verdict.kind === 'marks' && verdict.wrong).toEqual(['current:V1', 'voltage:R1']);
  });

  it('take a current arrow on the rail to a branch for that branch, and no voltage arrow on a wire', async () => {
    // Along the top rail away from V1: against the current drawn down through V1 and R1.
    const drawing: Drawing = { ...down, currents: [...down.currents, { id: 'W4', forward: true }], voltages: [{ id: 'W1', forward: true }] };
    const learner = await learnerOf(drawing);
    expect(learner.currents[3].branch).toBe(learner.currents[0].branch);
    const verdict = checkArrows(asked, drawing, learner, elements);
    expect(verdict.kind === 'marks' && verdict.problems.map((p) => p.key)).toEqual(['conflict', 'notTaken', 'missingVoltage']);
    expect(verdict.kind === 'marks' && verdict.wrong).toEqual(['current:W4', 'voltage:W1']);
  });
});

describe('A3 junctions', () => {
  it('takes any point of a junction, and names extra and missing ones', async () => {
    const learner = await learnerOf(EMPTY_DRAWING);
    expect(checkJunctions([{ x: 200, y: 0 }, { x: 0, y: 220 }], learner)).toEqual({ kind: 'right' });
    expect(checkJunctions([{ x: 200, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 220 }], learner)).toEqual({ kind: 'right' });
    expect(checkJunctions([{ x: 0, y: 80 }, { x: 200, y: 0 }], learner)).toEqual({
      kind: 'marks',
      problems: [
        { key: 'extraJunction', n: 1 },
        { key: 'missingJunction', n: 1 },
      ],
      wrong: ['junction:0,80'],
    });
  });
});

describe('A4 loops', () => {
  it('are right when independent and enough', async () => {
    const loops = cycleLoop(cycleLoop([], faces[0]), faces[1]);
    expect(checkLoops(loops, await learnerOf({ ...down, loops }))).toEqual({ kind: 'right' });
    const one = cycleLoop([], faces[0]);
    expect(checkLoops(one, await learnerOf({ ...down, loops: one }))).toEqual({ kind: 'marks', problems: [{ key: 'tooFew', n: 2 }], wrong: [] });
    const twice = [...one, { ...one[0], clockwise: false }];
    const verdict = checkLoops(twice, await learnerOf({ ...down, loops: twice }));
    expect(verdict.kind === 'marks' && verdict.problems.map((p) => p.key)).toEqual(['dependent']);
  });
});

describe('A8 signs', () => {
  it('follow the learner’s own arrows', async () => {
    const loops = cycleLoop([], faces[0]);
    const learner = await learnerOf({ ...down, loops });
    const junction = learner.junctions.find((j) => !j.dropped)!;
    // All three currents drawn down: one flows into the top junction, two flow out of it… or the other way.
    expect(junction.terms.map((t) => t.minus)).toEqual([true, true, true]);
    const answer = Object.fromEntries(junction.terms.map((t, k) => [k, t.minus ? '-' : '+']));
    expect(checkSigns(junction.terms, answer)).toEqual({ kind: 'right' });
    expect(checkSigns(junction.terms, { ...answer, 1: '+' })).toEqual({ kind: 'some', wrong: ['1'] });
    expect(checkSigns(junction.terms, {})).toEqual({ kind: 'some', wrong: ['0', '1', '2'] });
  });
});

describe('marks shown', () => {
  const engine = { currents: [{ id: 'R1', forward: true }], voltages: [{ id: 'R1', forward: true }], loops: [{ at: { x: 0, y: 0 }, clockwise: true, members: ['R1'] }] };
  const own: Drawing = { ...EMPTY_DRAWING, currents: [{ id: 'R3', forward: false }] };
  const off = { currentArrows: false, voltageArrows: false, loops: false };

  it('never shows the engine’s marks for what no station asks, only the learner’s and the sheet’s', () => {
    const asked = { currents: false, voltages: false, junctions: false, loops: false };
    const shown = shownMarks(effectiveDrawing(own, asked, engine), own, asked, off);
    expect(shown.currents).toEqual(own.currents);
    expect(shown.voltages).toEqual([]);
    expect(shown.loops).toEqual([]);
  });

  it('shows what a station asks as the learner draws it, and leaves the editor’s aids to the editor', () => {
    const asked = { currents: true, voltages: false, junctions: false, loops: false };
    expect(shownMarks(effectiveDrawing(own, asked, engine), own, asked, off).currents).toEqual(own.currents);
    const on = { currentArrows: true, voltageArrows: true, loops: true };
    const none = { currents: false, voltages: false, junctions: false, loops: false };
    expect(shownMarks(effectiveDrawing(own, none, engine), own, none, on)).toMatchObject({ currents: [], voltages: [], loops: [] });
  });
});

describe('marks no station asks for', () => {
  const none = { currents: false, voltages: false, junctions: false, loops: false };
  let engine: ReturnType<typeof engineDrawing>;
  beforeAll(async () => {
    engine = engineDrawing(await api.solveKirchhoff(toKirchhoffRequest(elements)), elements);
  });
  const judge = async (own: Drawing, asked = none) => checkUnasked(own, engine, asked, await learnerOf(unaskedDrawing(own, engine)), elements, 'consumer');

  it('are told only what is wrong, never what is still missing', async () => {
    expect(await judge({ ...EMPTY_DRAWING, currents: [{ id: 'R1', forward: true }] })).toEqual({ kind: 'right' });
    expect(await judge({ ...EMPTY_DRAWING, junctions: [{ x: 200, y: 0 }] })).toEqual({ kind: 'right' });
    expect(await judge({ ...EMPTY_DRAWING, loops: cycleLoop([], faces[0]) })).toEqual({ kind: 'right' });
  });

  it('name arrows against each other or against the system, junctions that are none and loops that follow', async () => {
    const one = cycleLoop([], faces[0]);
    const own: Drawing = {
      ...EMPTY_DRAWING,
      currents: [{ id: 'R1', forward: true }, { id: 'V1', forward: false }],
      voltages: [{ id: 'R1', forward: false }],
      junctions: [{ x: 0, y: 80 }],
      loops: [...one, { ...one[0], clockwise: false }],
    };
    const verdict = await judge(own);
    expect(verdict.kind === 'marks' && verdict.problems.map((p) => p.key)).toEqual(['conflict', 'system', 'extraJunction', 'dependent']);
    expect(verdict.kind === 'marks' && verdict.wrong).toEqual(['current:V1', 'voltage:R1', 'junction:0,80', expect.stringMatching(/^loop:/)]);
  });

  it('judge voltage arrows without current arrows of the learner’s against the engine’s', async () => {
    const solved = await api.solveKirchhoff(toKirchhoffRequest(elements));
    const voltages = fittingVoltages(solved.branches.flatMap((b) => b.members.filter((m) => !m.internal)), elements, 'consumer');
    expect(await judge({ ...EMPTY_DRAWING, voltages })).toEqual({ kind: 'right' });
    const turned = voltages.map((v) => (v.id === 'R2' ? { ...v, forward: !v.forward } : v));
    expect(await judge({ ...EMPTY_DRAWING, voltages: turned })).toEqual({ kind: 'marks', problems: [{ key: 'system' }], wrong: ['voltage:R2'] });
  });

  it('leave the kinds a station asks for to that station', async () => {
    const own: Drawing = { ...EMPTY_DRAWING, currents: [{ id: 'R1', forward: true }, { id: 'V1', forward: false }], junctions: [{ x: 0, y: 80 }] };
    expect(await judge(own, { ...none, currents: true, junctions: true })).toEqual({ kind: 'right' });
  });
});
