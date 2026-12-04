import { makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { api, type Kirchhoff } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { checkStation, ruleOf, solveChanged, valueOf, type Context } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { frameSpan } from '@app/figures/circuit/useFigureMarks';
import { withRightModels } from '@app/worksheet/answers';
import { EMPTY_DRAWING, engineDrawing, toLearnerRequest } from '@app/worksheet/drawing';
import { expectAllOnPhone } from '@app/test/family-tests';
import { GIVEN, REAL_SOURCE } from './generator';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b6-${k}`);

/** Every quantity a value of the text may stand for, as the engine has it. */
const quantityOf = (solution: Kirchhoff, shorted: Kirchhoff, symbol: string) =>
  ({
    Uq: valueOf(solution, 'Uq', 'voltage'),
    Ri: valueOf(solution, 'Ri', 'resistance'),
    RL: valueOf(solution, 'RL', 'resistance'),
    I: valueOf(solution, 'RL', 'current'),
    Ukl: valueOf(solution, 'RL', 'voltage'),
    Ik: valueOf(shorted, 'Ri', 'current'),
  })[symbol];

describe.each(GIVEN.map((v) => [v.id] as const))('B6 given %s', (given) => {
  it('gives in the text the values of the circuit it solves', async () => {
    for (const seed of SEEDS) {
      const worksheet = makeSheet(REAL_SOURCE, seed, given);
      const elements = withRightModels(worksheet);
      const solution = await api.solveKirchhoff(toKirchhoffRequest(elements));
      const shorted = (await solveChanged(elements, [{ part: 'RL', set: { r: '0\\Omega' } }]))!;
      const station = worksheet.parts[0].stations.find((s) => s.id === 'given')!;
      if (station.check.type !== 'assign') throw new Error('A5 expected');
      for (const item of station.check.items) {
        const value = quantityOf(solution, shorted, item.answers[0])!;
        const text = typeof item.value === 'string' ? item.value : item.value.en;
        const ratio = await api.evaluate(`\\frac{${text}}{${value.result}}`);
        expect(Number(ratio.value), `${seed}: ${text} as ${item.answers[0]}`).toBeCloseTo(1, 9);
      }
    }
  });

  it('keeps the values in the ranges of a real battery', async () => {
    for (const seed of SEEDS) {
      const worksheet = makeSheet(REAL_SOURCE, seed, given);
      const solution = await api.solveKirchhoff(toKirchhoffRequest(withRightModels(worksheet)));
      const number = (part: string, quantity: 'voltage' | 'current') => Math.abs(Number(valueOf(solution, part, quantity)!.value));
      // The battery keeps more than 60 % of its voltage under load, and loses some.
      const share = (await api.evaluate(`\\frac{${valueOf(solution, 'RL', 'voltage')!.result}}{${valueOf(solution, 'Uq', 'voltage')!.result}}`)).value;
      expect(Number(share), seed).toBeGreaterThan(0.6);
      expect(Number(share), seed).toBeLessThan(1);
      expect(number('Uq', 'voltage')).toBeGreaterThan(0);
    }
  });

  it('takes the engine’s arrows as the learner’s (A2), and their loop rule through the battery and the load (A8)', async () => {
    for (const seed of SEEDS.slice(0, 6)) {
      const worksheet = makeSheet(REAL_SOURCE, seed, given);
      const elements = withRightModels(worksheet);
      const solution = await api.solveKirchhoff(toKirchhoffRequest(elements));
      const model = worksheet.parts[0].stations.find((s) => s.id === 'model')!;
      if (model.check.type !== 'model') throw new Error('A1 expected');
      const battery = { ...worksheet.figure!.frames[0], label: 'battery', terminals: model.check.options.find((o) => o.right)!.terminals! };
      const drawing = { ...EMPTY_DRAWING, ...engineDrawing(solution, elements), spans: [frameSpan(battery, elements)!] };
      const withLearner = await api.solveKirchhoff({ ...toKirchhoffRequest(elements), learner: toLearnerRequest(drawing, elements) });
      const context: Context = { elements, solution: withLearner, drawing };
      const station = (id: string) => worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === id)!;
      expect(drawing.spans[0].name).toBe('U_{\\mathrm{AB}}');
      expect(await checkStation(station('arrows').check, drawing, context), seed).toEqual({ kind: 'right' });
      const signs = station('loop-signs').check;
      if (signs.type !== 'signs') throw new Error('A8 expected');
      const rule = ruleOf(signs, withLearner.learner)!;
      expect(rule.terms.length, `${seed} ${rule.latex}`).toBe(3);
      const answer = Object.fromEntries(rule.terms.map((t, k) => [k, t.minus ? '-' : '+']));
      expect(await checkStation(signs, answer, context), seed).toEqual({ kind: 'right' });
      // One sign turned round is wrong.
      expect((await checkStation(signs, { ...answer, 0: rule.terms[0].minus ? '+' : '-' }, context)).kind, seed).not.toBe('right');
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(makeSheet(REAL_SOURCE, 'phone', given)));

  it('draws different tasks from different seeds', () => {
    const tasks = new Set(SEEDS.map((seed) => JSON.stringify(makeSheet(REAL_SOURCE, seed, given).scenario)));
    expect(tasks.size).toBeGreaterThan(SEEDS.length / 2);
  });
});
