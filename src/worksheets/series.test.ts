import { beforeAll, describe, expect, it } from 'vitest';
import { api, type CircuitValue } from '@quantus/api';
import { valueOf } from '../check';
import { Random } from '../generate/random';
import { amperes, engine, ohms, volts } from '../generate/values';
import { loadEngineForTests } from '../test/engine';
import { drawnAndSolved, expectAllOnPhone, magnitude } from './family-tests';
import { drawChain, GIVEN, SCENARIOS, SERIES, SOURCE } from './series';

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
      expect(i, seed).toBeGreaterThanOrEqual(scenario.current[0] * 0.999);
      expect(i, seed).toBeLessThanOrEqual(scenario.current[1] * 1.001);
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(SERIES.make(new Random('phone'), given)));
});

it('draws every scenario from some seed', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => new Random(`s${k}`).pick(SCENARIOS).id));
  expect(seen.size).toBe(SCENARIOS.length);
});
