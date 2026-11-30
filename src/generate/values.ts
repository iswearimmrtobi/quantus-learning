import type { Random } from './random';

/** The E12 series: the resistor values of each decade one buys most often. */
export const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];

/** The E24 series, twice as fine. */
export const E24 = [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];

/** The values of `series` from `min` to `max`, over every decade between them. */
export function seriesValues(min: number, max: number, series: number[] = E12): number[] {
  const values: number[] = [];
  for (let decade = Math.floor(Math.log10(min)); 10 ** decade <= max; decade++)
    for (const base of series) {
      // Rounded, so that 4.7 · 10³ is 4700 and not 4700.000000000001.
      const value = Number((base * 10 ** decade).toPrecision(3));
      if (value >= min && value <= max) values.push(value);
    }
  return values;
}

/** A resistance from `series` between `min` and `max`, in ohms. */
export const resistor = (random: Random, min: number, max: number, series: number[] = E12) => random.pick(seriesValues(min, max, series));

/** A value from `min` to `max` in steps of `step`, such as 0.5 A steps of a current. */
export function stepped(random: Random, min: number, max: number, step: number): number {
  const steps = Math.round((max - min) / step);
  return Number((min + random.int(0, steps) * step).toPrecision(12));
}

/**
 * Nominal voltages of real batteries, by kind: what is printed on them. A pack is cells in series:
 * lithium-ion tool and bike packs are multiples of 3.6 V, lead-acid of 2 V.
 */
export const BATTERIES = {
  /** AA, AAA, C, D. */
  alkaline: [1.5, 3, 4.5, 6, 9],
  /** NiMH rechargeables. */
  nimh: [1.2, 2.4, 4.8, 8.4, 9.6],
  /** Phones, tools, e-bikes. */
  lithium: [3.6, 3.7, 7.2, 10.8, 14.4, 18, 36, 48],
  /** Cars and motorhomes. */
  leadAcid: [6, 12, 24],
} as const;
