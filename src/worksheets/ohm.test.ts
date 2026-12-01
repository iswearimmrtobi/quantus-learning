import { beforeAll, describe, expect, it } from 'vitest';
import { valueOf } from '../check';
import { Random } from '../generate/random';
import { loadEngineForTests } from '../test/engine';
import { drawnAndSolved, expectAllOnPhone, expectGivenValuesOfCircuit, magnitude } from './family-tests';
import { DEVICE, GIVEN, OHM_LAW, SOURCE } from './ohm';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b1-${k}`);

describe.each(GIVEN.map((v) => [v.id] as const))('B1 given %s', (given) => {
  it('gives in the text the values of the circuit it solves', async () => {
    for (const seed of SEEDS) {
      const { worksheet, elements, solution } = await drawnAndSolved(OHM_LAW, seed, given);
      await expectGivenValuesOfCircuit(worksheet, elements, solution, (symbol, s) =>
        symbol === 'u' ? valueOf(s, SOURCE, 'voltage') : valueOf(s, DEVICE, ({ i: 'current', r: 'resistance', p: 'power' } as const)[symbol as 'i']),
      );
    }
  });

  it('keeps the devices in their ranges: up to 6 A and 1.5 kW', async () => {
    for (const seed of SEEDS) {
      const { solution } = await drawnAndSolved(OHM_LAW, seed, given);
      expect(await magnitude(valueOf(solution, DEVICE, 'current'), 'A'), seed).toBeLessThanOrEqual(6);
      expect(await magnitude(valueOf(solution, DEVICE, 'power'), 'W'), seed).toBeLessThanOrEqual(1500);
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(OHM_LAW.make(new Random('phone'), given)));
});
