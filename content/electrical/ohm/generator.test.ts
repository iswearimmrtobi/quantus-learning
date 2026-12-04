import { makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { valueOf } from '@app/check';
import { Random } from '@sdk/random';
import { judgeAsked } from '@app/worksheet/lines';
import { loadEngineForTests } from '@app/test/engine';
import { drawnAndSolved, expectAllOnPhone, expectGivenValuesOfCircuit, magnitude } from '@app/test/family-tests';
import { DEVICE, GIVEN, OHM_LAW, SOURCE } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b1-${k}`);

describe.each(GIVEN.map((v) => [v.id] as const))('B1 given %s', (given) => {
  it('gives in the text the values of the circuit it solves', async () => {
    for (const seed of SEEDS) {
      const { worksheet, elements, solution } = await drawnAndSolved(OHM_LAW, seed, given);
      await expectGivenValuesOfCircuit(worksheet, elements, solution, (symbol, s) =>
        symbol === 'u' ? valueOf(s, SOURCE, 'voltage') : valueOf(s, DEVICE, ({ i: 'current', r: 'resistance' } as const)[symbol as 'i']),
      );
    }
  });

  it('keeps each load’s current in its scenario’s range', async () => {
    for (const seed of SEEDS) {
      const scenario = new Random(seed).pick(SCENARIOS);
      const { solution } = await drawnAndSolved(OHM_LAW, seed, given);
      const i = await magnitude(valueOf(solution, DEVICE, 'current'), 'A');
      expect(i, seed).toBeGreaterThanOrEqual(scenario.current.from * 0.999);
      expect(i, seed).toBeLessThanOrEqual(scenario.current.to * 1.001);
    }
  });

  it('asks the one of U, I, R the text does not give, and nothing of power or energy', () => {
    for (const seed of SEEDS) {
      const worksheet = makeSheet(OHM_LAW, seed, given);
      const stations = [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further];
      const asked = stations.find((s) => s.id === 'asked')!.check;
      if (asked.type !== 'asked') throw new Error('No A28 station "asked".');
      const keys = { voltage: 'u', current: 'i', resistance: 'r' } as Record<string, string>;
      const calculated = stations.filter((s) => s.kind === 'A10').map((s) => keys[s.id]);
      expect(calculated, seed).toHaveLength(1);
      expect(asked.quantities.map((q) => q.id), seed).toEqual(calculated);
      expect(judgeAsked(asked.quantities, calculated.map((k) => k.toUpperCase())), seed).toMatchObject({ kind: 'right' });
      for (const station of stations) {
        const check = station.check;
        if (check.type === 'value') expect(['voltage', 'current', 'resistance', undefined], station.id).toContain(check.quantity);
        if (check.type === 'tendency') for (const q of check.quantities) expect(q.quantity, station.id).not.toBe('power');
      }
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(makeSheet(OHM_LAW, 'phone', given)));
});

it('draws every scenario from some seed', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => new Random(`s${k}`).pick(SCENARIOS).id));
  expect(seen.size).toBe(SCENARIOS.length);
});
