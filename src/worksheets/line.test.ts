import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { expectedOf, solveChanged, valueOf } from '../check';
import { Random } from '../generate/random';
import { loadEngineForTests } from '../test/engine';
import { rightComponent } from '../worksheet/answers';
import type { Station } from '../worksheet/model';
import { drawnAndSolved, expectAllOnPhone, magnitude } from './family-tests';
import { CORES, drawLine, GIVEN, LINE, LOAD, SCENARIOS, SOURCE } from './line';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b3-${k}`);

const stationOf = (stations: Station[], id: string) => stations.find((s) => s.id === id);

describe.each(GIVEN.map((v) => [v.id] as const))('B3 given %s', (given) => {
  it('gives each core the resistance of its metal, length, cross-section and temperature, or the one measured', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const d = drawLine(random, random.pick(SCENARIOS), given);
      const { solution } = await drawnAndSolved(LINE, seed, given);
      for (const core of CORES) expect((await magnitude(valueOf(solution, core, 'resistance'), 'Ω')) / d.core, `${seed} ${core}`).toBeCloseTo(1, given === 'measured' ? 9 : 6);
      // The cable takes 1 % to 15 % of the supply.
      const drop = 1 - (await magnitude(valueOf(solution, LOAD, 'voltage'), 'V')) / (await magnitude(valueOf(solution, SOURCE, 'voltage'), 'V'));
      expect(drop, seed).toBeGreaterThan(0.01);
      expect(drop, seed).toBeLessThan(0.15);
    }
  });

  it('chooses the thinnest cable that keeps the drop within 3 %', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const d = drawLine(random, random.pick(SCENARIOS), given);
      const { worksheet, elements } = await drawnAndSolved(LINE, seed, given);
      const rating = stationOf(worksheet.parts.flatMap((p) => p.stations), 'rating')!;
      if (rating.check.type !== 'component') throw new Error('No A21 station.');
      const right = rightComponent(rating.check)!;
      const smaller = rating.check.options.filter((o) => o.value < right.value).at(-1);
      // The cores of another cross-section: a measured resistance scaled to it.
      const dropWith = async (area: number) => {
        const set = given === 'measured' ? { rOverride: `${d.core}\\cdot\\frac{${d.area}}{${area}}\\,\\Omega` } : { area: `${area}mm^2` };
        const after = await solveChanged(elements, CORES.map((id) => ({ part: id, set })));
        return 1 - (await magnitude(valueOf(after, LOAD, 'voltage'), 'V')) / d.u;
      };
      expect(await dropWith(right.value), seed).toBeLessThanOrEqual(0.03 + 1e-9);
      if (smaller) expect(await dropWith(smaller.value), seed).toBeGreaterThan(0.03);
    }
  });

  it('asks on the slider for the length that leaves the load 97 %, or for the length measured', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const d = drawLine(random, random.pick(SCENARIOS), given);
      const { worksheet, elements, solution } = await drawnAndSolved(LINE, seed, given);
      const stations = worksheet.parts.flatMap((p) => p.stations);
      if (given === 'measured') {
        const length = stationOf(stations, 'length')!;
        if (length.check.type !== 'value') throw new Error('No length station.');
        const value = await expectedOf(length.check, { elements, solution });
        expect(Number((await api.evaluate(`\\frac{${value!.result}}{1\\,\\mathrm{m}}`)).value) / d.length, seed).toBeCloseTo(1, 1);
        continue;
      }
      const explore = stationOf(stations, 'explore')!;
      if (explore.check.type !== 'value' || !explore.check.expected || !explore.slider) throw new Error('No A19 station.');
      const metres = Number((await api.evaluate(`\\frac{${explore.check.expected}}{1\\,\\mathrm{m}}`)).value);
      expect(metres, seed).toBeLessThan(explore.slider.max);
      const after = await solveChanged(elements, CORES.map((id) => ({ part: id, set: { length: `${metres}m` } })));
      expect((await magnitude(valueOf(after, LOAD, 'voltage'), 'V')) / d.u, seed).toBeCloseTo(0.97, 6);
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(LINE.make(new Random('phone'), given)));
});

it('draws every scenario from some seed', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => new Random(`s${k}`).pick(SCENARIOS).id));
  expect(seen.size).toBe(SCENARIOS.length);
});
