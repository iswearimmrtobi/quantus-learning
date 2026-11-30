import { beforeAll, describe, expect, it } from 'vitest';
import { valueOf } from '../check';
import { Random } from '../generate/random';
import { loadEngineForTests } from '../test/engine';
import { DIVIDER, drawDivider, GIVEN, outputOf, SCENARIOS } from './divider';
import { drawnAndSolved, expectAllOnPhone, magnitude } from './family-tests';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b8-${k}`);

describe.each(GIVEN.map((v) => [v.id] as const))('B8 given %s', (given) => {
  it('solves to the output drawn, a sensible share of the supply', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const d = drawDivider(random, scenario, given);
      const { solution } = await drawnAndSolved(DIVIDER, seed, given);
      const u2 = await magnitude(valueOf(solution, 'R2', 'voltage'), 'V');
      expect(u2 / outputOf(d), seed).toBeCloseTo(1, 9);
      expect(u2 / d.u, seed).toBeGreaterThan(0.1);
      expect(u2 / d.u, seed).toBeLessThan(0.9);
      expect(await magnitude(valueOf(solution, 'R1', 'resistance'), 'Ω'), seed).toBeCloseTo(d.r1, 6);
    }
  });

  it('gives the output to a tenth of a volt, when it gives it', async () => {
    if (given !== 'output') return;
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const d = drawDivider(random, random.pick(SCENARIOS), given);
      expect(Math.round(outputOf(d) * 10) / 10).toBeCloseTo(outputOf(d), 9);
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(DIVIDER.make(new Random('phone'), given)));
});
