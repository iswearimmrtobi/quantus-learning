import type { Random } from '@sdk/random';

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

/** The units drawn values carry; `Ω` and `µ` as Quantus names them. */
export type Unit = 'V' | 'A' | 'Ω' | 'W' | 'Wh' | 'Ah' | 'J' | 'h' | 's';

/** A drawn value with its unit, in the unit without a prefix: 4700 Ω, 0.02 A. */
export interface Amount {
  value: number;
  unit: Unit;
}

export const volts = (value: number): Amount => ({ value, unit: 'V' });
export const amperes = (value: number): Amount => ({ value, unit: 'A' });
export const ohms = (value: number): Amount => ({ value, unit: 'Ω' });
export const watts = (value: number): Amount => ({ value, unit: 'W' });

const PREFIXES: [number, string][] = [
  [1e6, 'M'],
  [1e3, 'k'],
  [1, ''],
  [1e-3, 'm'],
  [1e-6, 'µ'],
];

/** `x` to `digits` significant digits, without the noise of binary fractions. */
export const significant = (x: number, digits: number) => Number(x.toPrecision(digits));

/** Whether `x` has at most `digits` significant digits: 4.7, 0.25, 1200 at 3, not 1/3. */
export const isNice = (x: number, digits = 3) => Number.isFinite(x) && x !== 0 && Math.abs(significant(x, digits) - x) <= 1e-9 * Math.abs(x);

/**
 * Draws with `draw` until `ok` holds, so that values come out sensibly (a current with few digits,
 * a voltage drop that is not tiny). Throws if no draw of `tries` holds: the ranges are wrong.
 */
export function drawUntil<T>(draw: () => T, ok: (drawn: T) => boolean, tries = 500): T {
  for (let k = 0; k < tries; k++) {
    const drawn = draw();
    if (ok(drawn)) return drawn;
  }
  throw new Error(`No draw out of ${tries} came out sensibly.`);
}

/** The number in front of the prefix, and the prefix: 4700 Ω as 4.7 and k. Hours take none. */
function prefixed({ value, unit }: Amount): [number, string] {
  if (unit === 'h' || value === 0) return [significant(value, 6), ''];
  const [factor, prefix] = PREFIXES.find(([f]) => Math.abs(value) >= f * 0.9999995) ?? PREFIXES[PREFIXES.length - 1];
  return [significant(value / factor, 6), prefix];
}

/** A unit with its prefix in LaTeX: `k\Omega`, `\mu A`; ampere-hours as Quantus reads them, `A\cdot h`. */
const unitLatex = (prefix: string, unit: Unit) =>
  (prefix + (unit === 'Ah' ? 'A\\cdot h' : unit)).replace('µ', '\\mu ').replace('Ω', '\\Omega');

/** As Quantus reads it in a part's field or an expression: `4.7k\Omega`, `20mA`. */
export function engine(amount: Amount): string {
  const [number, prefix] = prefixed(amount);
  return `${number}${unitLatex(prefix, amount.unit)}`;
}

/** As a text shows it, LaTeX, with the decimal comma in German: `4{,}7\,\mathrm{k\Omega}`. */
export function tex(amount: Amount, language: string): string {
  const [number, prefix] = prefixed(amount);
  const shown = language === 'de' ? String(number).replace('.', '{,}') : String(number);
  return `${shown}\\,\\mathrm{${unitLatex(prefix, amount.unit)}}`;
}

/** A plain number as a text shows it: `2{,}5` in German. */
export const num = (x: number, language: string) => (language === 'de' ? String(significant(x, 6)).replace('.', '{,}') : String(significant(x, 6)));

/** Example answers for an empty value input, by quantity. */
export const PLACEHOLDER = { current: '2.5A', voltage: '12V', power: '10W', resistance: '4.7Ohm' };
