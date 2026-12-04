import { makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { expectedOf, valueOf } from '@app/check';
import { Random } from '@sdk/random';
import { loadEngineForTests } from '@app/test/engine';
import { rightComponent } from '@app/worksheet/answers';
import { drawnAndSolved, expectAllOnPhone, magnitude } from '@app/test/family-tests';
import { BODY, drawDevices, FUSES, GIVEN, LOOP, SOURCE } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 16 }, (_, k) => `b22-${k}`);

describe.each(GIVEN.map((v) => [v.id] as const))('B22 given %s', (given) => {
  it('draws currents that fit each task, as the engine solves them', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const d = drawDevices(random, scenario, given);
      const { worksheet, elements, solution } = await drawnAndSolved(FUSES, seed, given);
      const i = await magnitude(valueOf(solution, SOURCE, 'current'), 'A');
      const stations = worksheet.parts.flatMap((p) => p.stations);
      switch (scenario.id) {
        case 'kitchen':
          // Held as it is; the kettle tips it over 16 A.
          expect(i, seed).toBeLessThan(16);
          expect(i + 2000 / 230, seed).toBeGreaterThan(16);
          break;
        case 'workshop': {
          const rating = stations.find((s) => s.id === 'rating')!;
          if (rating.check.type !== 'component') throw new Error('No A21 station.');
          const right = rightComponent(rating.check)!;
          expect(right.value, seed).toBeGreaterThanOrEqual(i);
          expect(right.value, seed).toBeLessThanOrEqual(20);
          break;
        }
        case 'short': {
          const short = stations.find((s) => s.id === 'short')!;
          if (short.check.type !== 'value') throw new Error('No short-circuit station.');
          const value = await expectedOf(short.check, { elements, solution });
          expect((await magnitude(value as never, 'A')) / (230 / d.rs), seed).toBeCloseTo(1, 9);
          expect(230 / d.rs, seed).toBeGreaterThan(80);
          expect(await magnitude(valueOf(solution, LOOP, 'resistance'), 'Ω'), seed).toBeCloseTo(d.rs, 9);
          break;
        }
        case 'rcd':
          expect(await magnitude(valueOf(solution, BODY, 'current'), 'A'), seed).toBeCloseTo(0.23, 9);
          break;
      }
      expect(i / d.i, seed).toBeLessThan(scenario.id === 'rcd' ? 1.1 : 1.000001);
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(makeSheet(FUSES, 'phone', given)));
});

it('draws every scenario from some seed', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => new Random(`s${k}`).pick(SCENARIOS).id));
  expect(seen.size).toBe(SCENARIOS.length);
});
