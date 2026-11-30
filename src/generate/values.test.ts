import { describe, expect, it } from 'vitest';
import { Random } from './random';
import { E12, E24, resistor, seriesValues, stepped } from './values';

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
