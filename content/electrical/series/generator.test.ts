import { makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { api, type CircuitValue } from '@quantus/api';
import { valueOf } from '@app/check';
import { Random } from '@sdk/random';
import { amperes, engine, ohms, volts } from '@sdk/values';
import { loadEngineForTests } from '@app/test/engine';
import { layOut, slotsOf } from '@app/worksheet/state';
import { drawnAndSolved, expectAllOnPhone, magnitude } from '@app/test/family-tests';
import { drawChain, GIVEN, SERIES, SOURCE } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b4-${k}`);

/** Whether the engine's value is the drawn one. */
async function expectSame(value: CircuitValue | null, drawn: string, what: string) {
  const ratio = await api.evaluate(`\\frac{${drawn}}{${value!.result}}`);
  // Worked-out values are written to six digits here; the circuit has them exactly.
  expect(Math.abs(Number(ratio.value)), what).toBeCloseTo(1, 5);
}

describe.each(GIVEN.map((v) => [v.id] as const))('B4 given %s', (given) => {
  it('draws the chain the text names, and the circuit solves to it', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const chain = drawChain(random, scenario, given);
      const { solution } = await drawnAndSolved(SERIES, seed, given);
      await expectSame(valueOf(solution, SOURCE, 'voltage'), engine(volts(chain.u)), `${seed} U`);
      for (const link of chain.links) {
        await expectSame(valueOf(solution, link.id, 'current'), engine(amperes(chain.i)), `${seed} I through ${link.id}`);
        if (link.drop) await expectSame(valueOf(solution, link.id, 'voltage'), engine(volts(link.value)), `${seed} ${link.id}`);
        else await expectSame(valueOf(solution, link.id, 'resistance'), engine(ohms(link.value)), `${seed} ${link.id}`);
      }
    }
  });

  it('keeps the current in the scenario’s range', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const { solution } = await drawnAndSolved(SERIES, seed, given);
      const i = await magnitude(valueOf(solution, SOURCE, 'current'), 'A');
      expect(i, seed).toBeGreaterThanOrEqual(scenario.current.from * 0.999);
      expect(i, seed).toBeLessThanOrEqual(scenario.current.to * 1.001);
    }
  });

  it('asks for the component the chain needs, as the engine works it out', async () => {
    for (const seed of SEEDS) {
      const { worksheet, solution } = await drawnAndSolved(SERIES, seed, given);
      const rating = worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === 'rating')!;
      if (rating.check.type !== 'component') throw new Error('No A21 station.');
      const scenario = new Random(seed).pick(SCENARIOS).id;
      const need =
        scenario === 'led'
          ? 2 * (await magnitude(valueOf(solution, 'Rv', 'power'), 'W'))
          : scenario === 'cable'
            ? await magnitude(valueOf(solution, SOURCE, 'power'), 'W')
            : scenario === 'heater'
              ? // The high stage, R2 bridged: the whole voltage across R1.
                (await magnitude(valueOf(solution, SOURCE, 'voltage'), 'V')) / (await magnitude(valueOf(solution, 'R1', 'resistance'), '\\Omega'))
              : await magnitude(valueOf(solution, SOURCE, 'current'), 'A');
      expect(rating.check.min! / need, seed).toBeCloseTo(1, 6);
    }
  });

  it('builds the chain again where one part is open, on a desktop; chooses it elsewhere', () => {
    const sheets = SEEDS.map((seed) => makeSheet(SERIES, seed, given));
    const built = sheets.filter((w) => w.parts.some((p) => p.stations.some((s) => s.id === 'build')));
    expect(built.length).toBeGreaterThan(0);
    for (const worksheet of built) {
      expect(slotsOf(layOut(worksheet, 'phone')).find((slot) => slot.id === 'build')?.station?.kind).toBe('A1');
      expect(slotsOf(layOut(worksheet, 'tablet')).find((slot) => slot.id === 'build')?.station?.kind).toBe('A1');
      expect(slotsOf(layOut(worksheet, 'desktop')).find((slot) => slot.id === 'build')?.station?.kind).toBe('A15');
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(makeSheet(SERIES, 'phone', given)));
});

it('draws every scenario from some seed', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => new Random(`s${k}`).pick(SCENARIOS).id));
  expect(seen.size).toBe(SCENARIOS.length);
});
