import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { expectedOf, valueOf } from '../check';
import { Random } from '../generate/random';
import { loadEngineForTests } from '../test/engine';
import { rightComponent } from '../worksheet/answers';
import { costOf, DEVICE, drawEnergy, ENERGY, energyOf, energySheet, GIVEN, SCENARIOS } from './energy';
import { drawnAndSolved, expectAllOnPhone, magnitude } from './family-tests';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b2-${k}`);

/** A value in a unit, as a plain number. */
const inUnit = async (latex: string, unit: string) => Number((await api.evaluate(`\\frac{${latex}}{1\\,\\mathrm{${unit}}}`)).value);

describe.each(GIVEN.map((v) => [v.id] as const))('B2 given %s', (given) => {
  it('gives the device the power drawn, and asks for its energy and cost', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const d = drawEnergy(random, scenario, given);
      const { worksheet, elements, solution } = await drawnAndSolved(ENERGY, seed, given);
      const p = await magnitude(valueOf(solution, DEVICE, 'power'), 'W');
      expect(p / d.p, seed).toBeCloseTo(1, 9);
      expect((await inUnit(energyOf(d), 'kWh')) / ((p * d.use.hours) / 1000), seed).toBeCloseTo(1, 9);
      const cost = Number((await api.evaluate(costOf(d))).value);
      expect(cost, seed).toBeGreaterThanOrEqual(0.5);
      expect(cost / (d.kwh * d.price), seed).toBeCloseTo(1, given === 'meter' ? 9 : 6);
      const station = [...worksheet.parts.flatMap((part) => part.stations)].find((s) => s.id === 'cost')!;
      if (station.check.type !== 'value') throw new Error('No cost station.');
      expect(Number((await expectedOf(station.check, { elements, solution }))!.value), seed).toBeCloseTo(cost, 9);
    }
  });

  it('chooses a breaker that carries the current, or a battery for a day', async () => {
    for (const seed of SEEDS) {
      const { worksheet, solution } = await drawnAndSolved(ENERGY, seed, given);
      const rating = worksheet.parts.flatMap((part) => part.stations).find((s) => s.id === 'rating');
      if (!rating || rating.check.type !== 'component') continue;
      const right = rightComponent(rating.check)!;
      const i = await magnitude(valueOf(solution, DEVICE, 'current'), 'A');
      if (rating.check.options[0].label.en.includes('Wh')) expect(right.value, seed).toBeGreaterThan(0);
      else expect(right.value, seed).toBeGreaterThanOrEqual(i);
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(ENERGY.make(new Random('phone'), given)));
});

it('draws every scenario from some seed', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => new Random(`s${k}`).pick(SCENARIOS).id));
  expect(seen.size).toBe(SCENARIOS.length);
});

describe('B2 on a battery', () => {
  const motorhome = SCENARIOS.find((s) => s.id === 'motorhome')!;

  it.each(GIVEN.map((v) => v.id))('asks how long the full battery lasts (given %s)', async (given) => {
    for (const seed of SEEDS) {
      const d = drawEnergy(new Random(seed), motorhome, given);
      const worksheet = energySheet(given, motorhome, d);
      const lasts = worksheet.parts.flatMap((part) => part.stations).find((s) => s.id === 'lasts')!;
      if (lasts.check.type !== 'value') throw new Error('No station "lasts".');
      const hours = await inUnit(lasts.check.expected!, 'h');
      expect(hours / (d.wh! / d.p), seed).toBeCloseTo(1, 9);
      expect(worksheet.scenario.de, seed).toContain(`${d.wh}\\,\\mathrm{Wh}`);
    }
  });

  it('asks nothing of a battery where the device runs from the mains', () => {
    const kettle = SCENARIOS.find((s) => s.id === 'kettle')!;
    const worksheet = energySheet('power', kettle, drawEnergy(new Random('k'), kettle, 'power'));
    expect(worksheet.parts.flatMap((part) => part.stations).some((s) => s.id === 'lasts')).toBe(false);
  });
});
