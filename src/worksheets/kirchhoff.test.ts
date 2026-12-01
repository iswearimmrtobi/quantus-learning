import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { balancesOf, checkStation, rounded, type Context } from '../check';
import { Random } from '../generate/random';
import { loadEngineForTests } from '../test/engine';
import { EMPTY_DRAWING, engineDrawing, toLearnerRequest } from '../worksheet/drawing';
import { drawnAndSolved, expectAllOnPhone } from './family-tests';
import { GIVEN, KIRCHHOFF, SCENARIOS } from './kirchhoff';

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

  it('loses no station on a phone', () => expectAllOnPhone(KIRCHHOFF.make(new Random('phone'), given)));
});

it('draws every scenario from some seed', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => new Random(`s${k}`).pick(SCENARIOS).id));
  expect(seen.size).toBe(SCENARIOS.length);
});
