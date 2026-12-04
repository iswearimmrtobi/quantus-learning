import { makeSheet } from '@app/worksheet/sheet';
import { text } from '@sdk/text';
import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { balancesOf, checkStation, rounded, valueOf, type Context } from '@app/check';
import { Random } from '@sdk/random';
import { loadEngineForTests } from '@app/test/engine';
import { EMPTY_DRAWING, engineDrawing, toLearnerRequest } from '@app/worksheet/drawing';
import { drawnAndSolved, expectAllOnPhone, magnitude } from '@app/test/family-tests';
import { drawValues, GIVEN, KIRCHHOFF } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 8 }, (_, k) => `b10-${k}`);

/** The worksheet a seed draws, with the engine's own marks as the learner's. */
async function marked(seed: string, given: string) {
  const { worksheet, elements, solution } = await drawnAndSolved(KIRCHHOFF, seed, given);
  const drawing = { ...EMPTY_DRAWING, ...engineDrawing(solution, elements) };
  const withLearner = await api.solveKirchhoff({ ...toKirchhoffRequest(elements), learner: toLearnerRequest(drawing, elements) });
  const context: Context = { elements, solution: withLearner, drawing };
  const station = (id: string) => worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === id)!;
  return { worksheet, context, station };
}

describe.each(GIVEN.map((v) => [v.id] as const))('B10 given %s', (given) => {
  it('takes the loop rules in the learner’s marks as the equation (A9)', async () => {
    for (const seed of SEEDS) {
      const { context, station } = await marked(seed, given);
      const learner = context.solution!.learner!;
      for (const loop of learner.loops) {
        for (const typed of [loop.latex, loop.currents]) expect(await checkStation(station('loop-equation').check, typed, context), `${seed} ${typed}`).toEqual({ kind: 'right' });
      }
    }
  });

  it('fills the table and balances the power (A12, A13)', async () => {
    for (const seed of SEEDS) {
      const { context, station } = await marked(seed, given);
      const table = station('table').check;
      if (table.type !== 'table') throw new Error('No table');
      const cells: Record<string, string> = {};
      for (const row of table.rows)
        for (const q of table.quantities) {
          const value = context.solution!.elements.find((e) => e.id === row.part)?.[q];
          cells[`${row.part}:${q}`] = rounded(value ?? null, 'en')!.replace(/\\,\\mathrm\{(.*)\}/, '$1').replace(/\\Omega\s*/, 'Ohm').replace(/\\mu\s*/, 'u');
        }
      expect(await checkStation(table, cells, context), seed).toEqual({ kind: 'right' });
      const ways = await balancesOf(context);
      expect(ways?.length, seed).toBeGreaterThan(0);
      const sum = (await api.evaluate(ways![0].generated)).result;
      expect(await checkStation({ type: 'balance' }, { generated: sum, consumed: sum }, context), seed).toEqual({ kind: 'right' });
    }
  });

  it('solves to the values drawn, and the voltage the text gives', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const drawn = drawValues(random, random.pick(SCENARIOS), given);
      const { worksheet, solution } = await drawnAndSolved(KIRCHHOFF, seed, given);
      const number = (part: string, quantity: 'voltage' | 'current') => magnitude(valueOf(solution, part, quantity), quantity === 'voltage' ? 'V' : 'A');
      expect((await number('R1', 'current')) / Math.abs(drawn.i1), seed).toBeCloseTo(1, 6);
      expect((await number('R2', 'current')) / Math.abs(drawn.i2), seed).toBeCloseTo(1, 6);
      expect((await number('R3', 'current')) / drawn.i3, seed).toBeCloseTo(1, 6);
      expect((await number('V2', 'voltage')) / drawn.u2Value, seed).toBeCloseTo(1, 6);
      if (given === 'terminal') {
        // The voltmeter's reading in the text is the load's voltage exactly.
        const reading = text(worksheet.scenario, 'en').match(/U_\{\\mathrm\{AB\}\} = ([^$]+)\$/)![1];
        const ratio = await api.evaluate(`\\frac{${reading}}{${valueOf(solution, 'R3', 'voltage')!.result}}`);
        expect(Math.abs(Number(ratio.value)), seed).toBeCloseTo(1, 9);
      }
    }
  });

  it('keeps both sources clearly delivering or charged, the second near its range', () => {
    for (const seed of Array.from({ length: 40 }, (_, k) => `range-${k}`)) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const drawn = drawValues(random, scenario, given);
      const range = scenario.sources[1].voltage;
      expect(Math.abs(drawn.i1), seed).toBeGreaterThan(0.05 * drawn.i3);
      expect(Math.abs(drawn.i2), seed).toBeGreaterThan(0.05 * drawn.i3);
      expect(drawn.u2Value, seed).toBeGreaterThan(range.from - 0.5);
      expect(drawn.u2Value, seed).toBeLessThan(range.to + 0.5);
      // The load's voltage lies between what the two sources alone would give it.
      expect(drawn.u, seed).toBeLessThan(Math.max(drawn.u1, drawn.u2Value));
    }
  });

  it('draws different tasks from different seeds', () => {
    const tasks = new Set(SEEDS.map((seed) => makeSheet(KIRCHHOFF, seed, given).scenario.en));
    expect(tasks.size).toBeGreaterThan(SEEDS.length / 2);
  });

  it('loses no station on a phone', () => expectAllOnPhone(makeSheet(KIRCHHOFF, 'phone', given)));
});

it('draws every scenario from some seed', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => new Random(`s${k}`).pick(SCENARIOS).id));
  expect(seen.size).toBe(SCENARIOS.length);
});
