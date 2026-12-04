import { makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { checkStation, expectedOf, type Context } from '@app/check';
import { Random } from '@sdk/random';
import { loadEngineForTests } from '@app/test/engine';
import { checkOrder } from '@app/worksheet/answers';
import type { Point } from '@quantus/schematic/geometry';
import type { Station } from '@app/worksheet/model';
import { drawnAndSolved, expectAllOnPhone } from '@app/test/family-tests';
import { drawValues, GIVEN, THEVENIN } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b12-${k}`);

/** A formula of the parts' symbols, worked out with the drawn values. */
async function evaluated(formula: string, symbols: Record<string, string>, values: Record<string, number>) {
  let latex = formula;
  // Longest symbols first, so that U_{1} is not taken for U.
  for (const [id, symbol] of Object.entries(symbols).sort((a, b) => b[1].length - a[1].length)) latex = latex.split(symbol).join(`(${values[id]})`);
  return Number((await api.evaluate(latex)).value);
}

const stationsOf = (stations: Station[]) => stations;

/** Where a source check looks, and at which parts. */
type SourceAt = { at: [Point, Point]; network: string[] };

describe.each(GIVEN.map((v) => [v.id] as const))('B12 given %s', (given) => {
  it('gives the equivalent source the textbook formulas give, A positive against B', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const v = drawValues(random, scenario);
      const { worksheet, elements, solution } = await drawnAndSolved(THEVENIN, seed, given);
      const context: Context = { elements, solution };
      const stations = stationsOf(worksheet.parts.flatMap((p) => p.stations));
      const source = stations.find((s) => s.id === 'source')!;
      const resistance = stations.find((s) => s.id === 'resistance')!;
      if (source.check.type !== 'value' || resistance.check.type !== 'value') throw new Error('No value stations.');
      const { at, network } = source.check as unknown as SourceAt;
      for (const quantity of ['voltage', 'resistance', 'current'] as const) {
        const value = Number((await expectedOf({ source: quantity, at, network }, context))!.value);
        const formula = await evaluated(scenario.formulas[quantity], scenario.symbols, v);
        const unit = (await expectedOf({ source: quantity, at, network }, context))!.unit!;
        // The engine names its unit with a prefix: kΩ, mA.
        const scale = unit.startsWith('k') ? 1000 : unit.startsWith('m') ? 0.001 : 1;
        expect((value * scale) / formula, `${seed} ${scenario.id} ${quantity}`).toBeCloseTo(1, 9);
        expect(value, `${seed} ${quantity}`).toBeGreaterThan(0);
      }
    }
  });

  it('takes the formula of the equivalent source, in symbols or with the values', async () => {
    for (const seed of SEEDS.slice(0, 4)) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const { worksheet, elements, solution } = await drawnAndSolved(THEVENIN, seed, given);
      const equation = worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === 'equation')!;
      if (equation.check.type !== 'equation') throw new Error('No A9 station.');
      const name = given === 'norton' ? 'I_{k}' : 'U_{0}';
      const formula = scenario.formulas[given === 'norton' ? 'current' : 'voltage'];
      expect(await checkStation(equation.check, `${name} = ${formula}`, { elements, solution }), seed).toEqual({ kind: 'right' });
      expect((await checkStation(equation.check, `${name} = ${formula} + 1`, { elements, solution })).kind, seed).not.toBe('right');
    }
  });

  it('adds the two supplies’ shares to the open-circuit voltage', async () => {
    for (const seed of SEEDS) {
      const { worksheet, elements, solution } = await drawnAndSolved(THEVENIN, seed, given);
      const stations = worksheet.parts.flatMap((p) => p.stations);
      const shares = stations.filter((s) => s.id.startsWith('share-'));
      if (!shares.length) continue;
      const context: Context = { elements, solution };
      const values = [];
      for (const share of shares) {
        if (share.check.type !== 'value') throw new Error('No share.');
        values.push(Number((await api.evaluate(`\\frac{${(await expectedOf(share.check, context))!.result}}{1\\,\\mathrm{V}}`)).value));
      }
      const { at, network } = stations.find((s) => s.id === 'source')!.check as unknown as SourceAt;
      const u0 = Number((await api.evaluate(`\\frac{${(await expectedOf({ source: 'voltage', at, network }, context))!.result}}{1\\,\\mathrm{V}}`)).value);
      expect((values[0] + values[1]) / u0, seed).toBeCloseTo(1, 9);
    }
  });

  it('orders the method as written, and starts out of order', () => {
    for (const seed of SEEDS) {
      const order = makeSheet(THEVENIN, seed, given).parts.flatMap((p) => p.stations).find((s) => s.id === 'order')!;
      if (order.check.type !== 'order') throw new Error('No A23 station.');
      expect(checkOrder(order.check, order.check.steps.map((s) => s.id))).toEqual({ kind: 'right' });
      expect(checkOrder(order.check, order.check.start).kind).not.toBe('right');
    }
  });

  it('names A and B on the network’s frame', () => {
    const worksheet = makeSheet(THEVENIN, 'frame', given);
    expect(worksheet.figure!.frames[0].terminals.map((t) => t.name)).toEqual(['A', 'B']);
    expect(worksheet.figure!.frames[0].members).not.toContain('RL');
  });

  it('loses no station on a phone', () => expectAllOnPhone(makeSheet(THEVENIN, 'phone', given)));
});

it('draws every scenario from some seed', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => new Random(`s${k}`).pick(SCENARIOS).id));
  expect(seen.size).toBe(SCENARIOS.length);
});
