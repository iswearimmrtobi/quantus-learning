import { makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { valueOf } from '@app/check';
import { Random } from '@sdk/random';
import { loadEngineForTests } from '@app/test/engine';
import { rightComponent } from '@app/worksheet/answers';
import { drawnAndSolved, expectAllOnPhone, magnitude } from '@app/test/family-tests';
import { drawDevices, GIVEN, PARALLEL, SOURCE } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b5-${k}`);

describe.each(GIVEN.map((v) => [v.id] as const))('B5 given %s', (given) => {
  it('gives every device the power drawn and the supply the total current drawn', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const drawn = drawDevices(random, scenario, given);
      const { solution } = await drawnAndSolved(PARALLEL, seed, given);
      for (const d of drawn.devices) expect((await magnitude(valueOf(solution, d.id, 'power'), 'W')) / d.p, `${seed} ${d.id}`).toBeCloseTo(1, 9);
      expect((await magnitude(valueOf(solution, SOURCE, 'current'), 'A')) / drawn.i, seed).toBeCloseTo(1, 9);
    }
  });

  it('keeps the fuse clearly held or clearly overloaded', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const { solution } = await drawnAndSolved(PARALLEL, seed, given);
      const i = await magnitude(valueOf(solution, SOURCE, 'current'), 'A');
      expect(Math.abs(i - scenario.fuse) / scenario.fuse, seed).toBeGreaterThan(0.1);
    }
  });

  it('asks for the smallest fuse at least the total current, as the engine has it', async () => {
    for (const seed of SEEDS) {
      const { worksheet, solution } = await drawnAndSolved(PARALLEL, seed, given);
      const rating = worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === 'rating')!;
      if (rating.check.type !== 'component') throw new Error('No A21 station.');
      const i = await magnitude(valueOf(solution, SOURCE, 'current'), 'A');
      expect(rating.check.min! / i, seed).toBeCloseTo(1, 9);
      expect(rightComponent(rating.check)!.value, seed).toBeGreaterThanOrEqual(i);
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(makeSheet(PARALLEL, 'phone', given)));
});
