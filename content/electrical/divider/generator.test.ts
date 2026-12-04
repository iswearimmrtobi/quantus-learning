import { makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { curveAt, solveChanged, valueOf } from '@app/check';
import { Random } from '@sdk/random';
import { loadEngineForTests } from '@app/test/engine';
import { DIVIDER, drawDivider, GIVEN, outputOf } from './generator';
import SCENARIOS from './scenarios';
import { drawnAndSolved, expectAllOnPhone, magnitude } from '@app/test/family-tests';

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
      if (scenario.output) {
        expect(u2, seed).toBeGreaterThanOrEqual(scenario.output[0] - 1e-9);
        expect(u2, seed).toBeLessThanOrEqual(scenario.output[1] + 1e-9);
      }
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

  it('asks on the slider for the R2 that gives a round share of the supply, which the plot shows', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const d = drawDivider(random, random.pick(SCENARIOS), given);
      const { worksheet, elements } = await drawnAndSolved(DIVIDER, seed, given);
      const explore = worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === 'explore')!;
      if (explore.check.type !== 'value' || !explore.check.expected || !explore.plot) throw new Error('No A19 station.');
      const after = await solveChanged(elements, [{ part: 'R2', set: { r: explore.check.expected } }]);
      const share = (await magnitude(valueOf(after, 'R2', 'voltage'), 'V')) / d.u;
      expect([0.5, 0.4, 0.3, 0.25, 0.2, 0.6].some((f) => Math.abs(share - f) < 1e-9), `${seed} ${share}`).toBe(true);
      // The plot is the output over R2 in kΩ.
      const r2 = (await magnitude(valueOf(after, 'R2', 'resistance'), 'Ω')) / 1000;
      const [plotted] = (await curveAt(explore.plot.latex, [r2]))!;
      expect(plotted / (share * d.u), seed).toBeCloseTo(1, 6);
      expect(r2, seed).toBeLessThanOrEqual(explore.slider!.max);
    }
  });

  it('keeps a level shifter’s output within what a 3.3 V input takes', () => {
    const level = SCENARIOS.find((s) => s.id === 'level')!;
    for (let k = 0; k < 40; k++) {
      const u2 = outputOf(drawDivider(new Random(`level-${k}`), level, given));
      expect(u2, `level-${k}`).toBeLessThanOrEqual(3.3 + 1e-9);
      expect(u2, `level-${k}`).toBeGreaterThanOrEqual(2.5 - 1e-9);
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(makeSheet(DIVIDER, 'phone', given)));
});
