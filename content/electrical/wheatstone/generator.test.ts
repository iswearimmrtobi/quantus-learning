import { makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { check, curveAt, solveChanged, tendencies, valueOf } from '@app/check';
import { Random } from '@sdk/random';
import { loadEngineForTests } from '@app/test/engine';
import { drawnAndSolved, expectAllOnPhone, magnitude } from '@app/test/family-tests';
import { balancingValue, bridgeFor, bridgeVoltage, GIVEN, SOURCE, WHEATSTONE } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b11-${k}`);

/** The engine's value of an expression, in its SI unit. */
const si = async (latex: string, unit: string) => Number((await api.evaluate(`\\frac{${latex}}{1\\,\\mathrm{${unit}}}`)).value);

describe.each(GIVEN.map((v) => [v.id] as const))('B11 given %s', (given) => {
  it('gives a bridge voltage that is the difference of the two lower voltages: zero at balance', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const drawn = bridgeFor(random, random.pick(SCENARIOS), given);
      const { solution } = await drawnAndSolved(WHEATSTONE, seed, given);
      const [u3, u4] = [valueOf(solution, 'R3', 'voltage'), valueOf(solution, 'R4', 'voltage')];
      const difference = Math.abs((await si(u3!.result!, 'V')) - (await si(u4!.result!, 'V')));
      if (given === 'balance') expect(difference, seed).toBeLessThan(1e-9);
      else {
        expect(Math.abs(await si(bridgeVoltage(drawn), 'V')), seed).toBeCloseTo(difference, 9);
        expect(Math.abs(drawn.ud), seed).toBeGreaterThan(0);
      }
      expect(await si(valueOf(solution, SOURCE, 'voltage')!.result!, 'V'), seed).toBeCloseTo(drawn.u, 9);
    }
  });

  it('balances the bridge with R1 R4 = R2 R3', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const drawn = bridgeFor(random, random.pick(SCENARIOS), given);
      const r2 = await si(balancingValue(drawn), 'Ω');
      expect(drawn.r1 * drawn.r4, seed).toBeCloseTo(r2 * drawn.r3, 6);
      if (given === 'balance') expect(drawn.r2 / r2, seed).toBeCloseTo(1, 9);
    }
  });

  it('asks at balance for the unknown R4, which the text does not give', async () => {
    if (given !== 'balance') return;
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const drawn = bridgeFor(random, random.pick(SCENARIOS), given);
      const { worksheet, solution } = await drawnAndSolved(WHEATSTONE, seed, given);
      const unknown = worksheet.parts[0].stations.find((s) => s.id === 'unknown')!.check;
      expect(unknown).toMatchObject({ type: 'value', part: 'R4', quantity: 'resistance' });
      expect(await si(valueOf(solution, 'R4', 'resistance')!.result!, 'Ω'), seed).toBeCloseTo(drawn.r4, 6);
      expect(worksheet.figure!.open, seed).toEqual(['R4']);
      expect(worksheet.scenario.de, seed).not.toContain('R_4 =');
      expect(worksheet.parts.flatMap((p) => p.stations).some((s) => s.id === 'explore'), seed).toBe(false);
    }
  });

  it('has the left arm stay and the sensor’s arm move when the sensor rises', async () => {
    for (const seed of SEEDS) {
      const { worksheet, elements, solution } = await drawnAndSolved(WHEATSTONE, seed, given);
      const station = worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === 'tendency')!.check;
      if (station.type !== 'tendency') throw new Error('No tendency');
      expect(await tendencies(station, { elements, solution }), seed).toEqual({ U4: 'up', I4: 'down', U3: 'same' });
    }
  });

  it('checks the first value station against the engine', async () => {
    const { worksheet, elements, solution } = await drawnAndSolved(WHEATSTONE, 'b11-check', given);
    const first = worksheet.parts[0].stations.find((s) => s.kind === 'A10')!.check;
    if (first.type !== 'value') throw new Error('No value');
    const expected = first.expected ?? valueOf(solution, first.part!, first.quantity!)!.result!;
    expect(await check((await api.evaluate(expected)).result, first, { elements, solution })).toEqual({ kind: 'right' });
  });

  it('balances the bridge on the slider where the plot crosses zero', async () => {
    if (given === 'balance') return;
    for (const seed of SEEDS) {
      const { worksheet, elements } = await drawnAndSolved(WHEATSTONE, seed, given);
      const explore = worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === 'explore')!;
      if (explore.check.type !== 'value' || !explore.check.expected || !explore.plot || !explore.slider) throw new Error('No A19 station.');
      const balanced = Number((await api.evaluate(`\\frac{${explore.check.expected}}{1\\,\\Omega}`)).value);
      expect(balanced > explore.slider.min && balanced < explore.slider.max, seed).toBe(true);
      const [ud] = (await curveAt(explore.plot.latex, [balanced]))!;
      expect(Math.abs(ud), seed).toBeLessThan(1e-9);
      // The figure with R2 there shows no current through the middle: both middles at the same voltage.
      const after = await solveChanged(elements, [{ part: 'R2', set: { r: explore.check.expected } }]);
      const [u3, u4] = [await magnitude(valueOf(after, 'R3', 'voltage'), 'V'), await magnitude(valueOf(after, 'R4', 'voltage'), 'V')];
      expect(u3 / u4, seed).toBeCloseTo(1, 9);
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(makeSheet(WHEATSTONE, 'phone', given)));
});

it('draws every scenario from some seed', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => new Random(`s${k}`).pick(SCENARIOS).id));
  expect(seen.size).toBe(SCENARIOS.length);
});
