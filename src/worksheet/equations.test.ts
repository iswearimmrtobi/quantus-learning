import { beforeAll, describe, expect, it } from 'vitest';
import { api, type Kirchhoff } from '@quantus/api';
import { terminals, toKirchhoffRequest, type Point } from '@quantus/circuit/model';
import { facesOf } from '@quantus/schematic/taps';
import { checkEquation, type Context } from '../check';
import { ladder, part, series } from '../generate/circuit';
import { loadEngineForTests } from '../test/engine';
import { cycleLoop, EMPTY_DRAWING, toLearnerRequest, type Drawing } from './drawing';
import { frameSpan } from '../figures/circuit/useFigureMarks';
import { rulesOf } from './equations';

beforeAll(loadEngineForTests);

/** 12 V with R1 = 1 kΩ on the left, R3 = 2 kΩ in the middle, 9 V with R2 = 2 kΩ on the right. */
const circuit = ladder([
  series([part({ id: 'V1', kind: 'voltageSource', u: '12V' }), part({ id: 'R1', kind: 'resistor', r: '1k\\Omega' })], { id: 'source1' }),
  part({ id: 'R3', kind: 'resistor', r: '2k\\Omega' }, { id: 'load', terminals: ['A', 'B'] }),
  series([part({ id: 'V2', kind: 'voltageSource', u: '9V' }), part({ id: 'R2', kind: 'resistor', r: '2k\\Omega' })]),
]);
const { elements } = circuit;
const faces = facesOf(elements, (e) => Object.values(terminals(e)) as Point[]);

/** Down through R1 and R3, with both meshes clockwise and U_AB across the load. */
const load = circuit.frames.find((f) => f.id === 'load')!;
const drawing: Drawing = {
  ...EMPTY_DRAWING,
  currents: [
    { id: 'R1', forward: true },
    { id: 'R3', forward: true },
    { id: 'R2', forward: true },
  ],
  spans: [frameSpan({ ...load, label: 'load' }, elements)!],
  loops: cycleLoop(cycleLoop([], faces[0]), faces[1]),
};

let context: Context;
beforeAll(async () => {
  const solution: Kirchhoff = await api.solveKirchhoff({ ...toKirchhoffRequest(elements), learner: toLearnerRequest(drawing, elements) });
  context = { elements, solution, drawing };
});

const station = (rules: ('junction' | 'loop')[]) => ({ type: 'equation' as const, rules });

describe('A9 equations in the learner’s marks', () => {
  it('takes every junction rule and the loops with their sum', () => {
    const learner = context.solution!.learner!;
    expect(rulesOf(['junction'], learner)).toHaveLength(2);
    // Two loops, their sum and their difference.
    expect(rulesOf(['loop'], learner)).toHaveLength(4);
  });

  it('accepts a junction rule in any order, the dropped one too', async () => {
    const [top, bottom] = context.solution!.learner!.junctions;
    for (const rule of [top.latex, bottom.latex]) expect((await checkEquation(station(['junction']), rule, context)).kind).toBe('right');
  });

  it('accepts a loop rule with voltages, with Ohm’s law put in, or round the outer loop', async () => {
    const [first, second] = context.solution!.learner!.loops;
    for (const typed of [first.latex, first.currents, second.currents]) expect(await checkEquation(station(['loop']), typed, context), typed).toEqual({ kind: 'right' });
    // The outer loop: both sources and the two internal resistances, the load left out.
    const outer = await checkEquation(station(['loop']), '\\left(' + first.latex.replace('= 0', '') + '\\right) + \\left(' + second.latex.replace('= 0', '') + '\\right) = 0', context);
    expect(outer.kind).toBe('right');
  });

  it('knows the voltage between the frame’s terminals', async () => {
    // Round the first mesh: the source, R1 and the load, with I_1 counted down through R1.
    const verdicts = await Promise.all(
      ['U_{q1} = U_{\\mathrm{AB}} - R_1 I_1', 'U_{q1} = U_{AB} + R_1 I_1'].map((typed) => checkEquation(station(['loop']), typed, context)),
    );
    expect(verdicts).toEqual([{ kind: 'right' }, { kind: 'term', slip: 'sign', term: 'R_{1} \\cdot I_{1}' }]);
  });

  it('names the term with the wrong sign, and quantities the circuit lacks', async () => {
    const [top] = context.solution!.learner!.junctions;
    const flipped = top.terms.map((term, k) => (k === 0 ? !term.minus : term.minus) ? `- ${term.latex}` : `+ ${term.latex}`).join(' ') + ' = 0';
    expect(await checkEquation(station(['junction']), flipped, context)).toEqual({ kind: 'term', slip: 'sign', term: top.terms[0].latex });
    expect(await checkEquation(station(['junction']), 'I_1 + I_9 = 0', context)).toEqual({ kind: 'symbols', symbols: ['I_{9}'] });
    expect(await checkEquation(station(['junction']), 'I_1 + I_2', context)).toEqual({ kind: 'noEquation' });
  });

  it('checks a formula against an equation given', async () => {
    const wanted = { type: 'equation' as const, expected: ['U = R I'] };
    expect((await checkEquation(wanted, 'R = \\frac{U}{I}', context)).kind).toBe('right');
    expect((await checkEquation(wanted, 'R = U I', context)).kind).toBe('wrong');
  });
});
