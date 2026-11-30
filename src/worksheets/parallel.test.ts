import { beforeAll, describe, expect, it } from 'vitest';
import { valueOf } from '../check';
import { Random } from '../generate/random';
import { loadEngineForTests } from '../test/engine';
import { drawnAndSolved, expectAllOnPhone, magnitude } from './family-tests';
import { drawDevices, GIVEN, PARALLEL, SCENARIOS, SOURCE } from './parallel';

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

  it('loses no station on a phone', () => expectAllOnPhone(PARALLEL.make(new Random('phone'), given)));
});
