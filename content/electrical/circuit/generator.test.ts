import { makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { valueOf } from '@app/check';
import { Random } from '@sdk/random';
import { loadEngineForTests } from '@app/test/engine';
import { CIRCUIT, DEVICE, GIVEN, SOURCE } from './generator';
import SCENARIOS from './scenarios';
import { drawnAndSolved, expectAllOnPhone, magnitude } from '@app/test/family-tests';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b0-${k}`);

describe.each(GIVEN.map((v) => [v.id] as const))('B0 given %s', (given) => {
  it('gives the load the whole voltage, and the source the current measured in the line', async () => {
    for (const seed of SEEDS) {
      const scenario = new Random(seed).pick(SCENARIOS);
      const { solution } = await drawnAndSolved(CIRCUIT, seed, given);
      const u = await magnitude(valueOf(solution, DEVICE, 'voltage'), 'V');
      const i = await magnitude(valueOf(solution, SOURCE, 'current'), 'A');
      expect(scenario.voltages, seed).toContain(Math.round(u * 1e9) / 1e9);
      expect(i, seed).toBeGreaterThanOrEqual(scenario.current.from - 1e-9);
      expect(i, seed).toBeLessThanOrEqual(scenario.current.to + 1e-9);
    }
  });

  it('shows a closed loop as the circuit that works, an open one and a shorted load as the ones that do not', () => {
    for (const seed of SEEDS) {
      const worksheet = makeSheet(CIRCUIT, seed, given);
      const closed = worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === 'closed')!;
      if (closed.check.type !== 'choice') throw new Error('No choice "closed".');
      const picture = (id: string) => closed.check.type === 'choice' && closed.check.options.find((o) => o.id === id)!.picture!;
      const wires = (id: string) => (picture(id) as { kind: string }[]).filter((e) => e.kind === 'wire').length;
      expect(closed.check.options.find((o) => o.right)!.id).toBe('closed');
      expect(wires('open'), seed).toBe(wires('closed') - 1);
      expect(wires('shorted'), seed).toBeGreaterThan(wires('closed'));
      expect((picture('shorted') as { id: string }[]).some((e) => e.id === DEVICE)).toBe(true);
    }
  });

  it('asks nothing of Ohm’s law, power or energy', () => {
    const worksheet = makeSheet(CIRCUIT, 'b0', given);
    for (const station of [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further]) {
      if (station.check.type === 'value') expect(['voltage', 'current'], station.id).toContain(station.check.quantity);
      expect(station.cards ?? [], station.id).not.toContain('ohm');
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(makeSheet(CIRCUIT, 'phone', given)));
});

it('draws every scenario from some seed', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => new Random(`s${k}`).pick(SCENARIOS).id));
  expect(seen.size).toBe(SCENARIOS.length);
});
