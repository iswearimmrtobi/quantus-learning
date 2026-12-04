import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { loadEngineForTests } from '../src/test/engine';
import { Random } from '@sdk/random';
import { amperes, drawUntil, E12, E24, engine, isNice, num, ohms, resistor, seriesValues, stepped, tex, volts, watts, type Amount } from '@sdk/values';

describe('E series', () => {
  it('has 12 and 24 values per decade', () => {
    expect(E12).toHaveLength(12);
    expect(E24).toHaveLength(24);
    for (const value of E12) expect(E24).toContain(value);
  });

  it('lists the values of a range over its decades', () => {
    expect(seriesValues(100, 1000)).toEqual([100, 120, 150, 180, 220, 270, 330, 390, 470, 560, 680, 820, 1000]);
    expect(seriesValues(0.5, 2)).toEqual([0.56, 0.68, 0.82, 1, 1.2, 1.5, 1.8]);
    expect(seriesValues(4000, 5000, E24)).toEqual([4300, 4700]);
  });

  it('draws resistors from the range', () => {
    const random = new Random('r');
    for (let k = 0; k < 100; k++) {
      const r = resistor(random, 1000, 10000);
      expect(seriesValues(1000, 10000)).toContain(r);
    }
  });

  it('draws stepped values without rounding noise', () => {
    const random = new Random('s');
    for (let k = 0; k < 100; k++) {
      const x = stepped(random, 0.5, 3, 0.1);
      expect(x).toBeGreaterThanOrEqual(0.5);
      expect(x).toBeLessThanOrEqual(3);
      expect(String(x)).toMatch(/^\d(\.\d)?$/);
    }
  });
});

describe('drawn values', () => {
  beforeAll(loadEngineForTests);

  it('knows which values come out sensibly', () => {
    expect(isNice(4.7)).toBe(true);
    expect(isNice(0.25)).toBe(true);
    expect(isNice(1200)).toBe(true);
    expect(isNice(0.1 + 0.2)).toBe(true);
    expect(isNice(1 / 3)).toBe(false);
    expect(isNice(1.234)).toBe(false);
    expect(isNice(1.234, 4)).toBe(true);
    expect(isNice(0)).toBe(false);
  });

  it('draws until a value comes out sensibly, and says when none does', () => {
    const random = new Random('d');
    const i = drawUntil(
      () => 12 / resistor(random, 10, 100),
      (x) => isNice(x, 2),
    );
    expect(isNice(i, 2)).toBe(true);
    expect(() => drawUntil(() => 1 / 3, (x) => isNice(x))).toThrow();
  });

  it('writes values with a prefix for Quantus and for the texts', () => {
    expect(engine(ohms(4700))).toBe('4.7k\\Omega');
    expect(engine(amperes(0.02))).toBe('20mA');
    expect(engine(ohms(0.075))).toBe('75m\\Omega');
    expect(engine(volts(12.6))).toBe('12.6V');
    expect(engine(amperes(2.5e-6))).toBe('2.5\\mu A');
    expect(tex(ohms(4700), 'de')).toBe('4{,}7\\,\\mathrm{k\\Omega}');
    expect(tex(ohms(4700), 'en')).toBe('4.7\\,\\mathrm{k\\Omega}');
    expect(tex(watts(1000), 'en')).toBe('1\\,\\mathrm{kW}');
    expect(num(2.5, 'de')).toBe('2{,}5');
  });

  it('writes what Quantus reads as the same value exactly', async () => {
    const amounts: Amount[] = [ohms(4700), ohms(0.075), amperes(0.02), amperes(2.5e-6), volts(12.6), watts(1500), { value: 3600, unit: 'Wh' }, { value: 2.5, unit: 'Ah' }, { value: 8, unit: 'h' }];
    for (const amount of amounts) {
      for (const written of [engine(amount), tex(amount, 'en'), tex(amount, 'de')]) {
        const ratio = await api.evaluate(`\\frac{${written}}{${amount.value}\\,\\mathrm{${amount.unit.replace('Ω', '\\Omega').replace('Ah', 'A\\cdot h')}}}`);
        expect(ratio.dimension, written).toBe('one');
        expect(Number(ratio.value), written).toBe(1);
      }
    }
  });
});
