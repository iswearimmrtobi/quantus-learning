import type { Issue } from './issues';
import type { DataPath, Loaded } from './yaml';

/**
 * Compact ranges (spec/lesson.md § Ranges): `1..4`, `1..4 step 0.5`, `0.002..0.05 step 0.001`,
 * `E12(100..10k)`. A list is a YAML list and needs no parsing. Bounds may carry an SI prefix,
 * never a unit; a range's values are equally likely.
 */
export type Range =
  | { kind: 'step'; from: number; to: number; step: number }
  | { kind: 'series'; series: SeriesName; from: number; to: number };

export type SeriesName = 'E6' | 'E12' | 'E24' | 'E48' | 'E96';

/** The E-series, one decade each, as the values are printed on the parts. */
export const E_SERIES: Record<SeriesName, readonly number[]> = {
  E6: [1.0, 1.5, 2.2, 3.3, 4.7, 6.8],
  E12: [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2],
  E24: [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1],
  E48: [
    1.0, 1.05, 1.1, 1.15, 1.21, 1.27, 1.33, 1.4, 1.47, 1.54, 1.62, 1.69, 1.78, 1.87, 1.96, 2.05, 2.15, 2.26, 2.37, 2.49, 2.61, 2.74, 2.87, 3.01, 3.16,
    3.32, 3.48, 3.65, 3.83, 4.02, 4.22, 4.42, 4.64, 4.87, 5.11, 5.36, 5.62, 5.9, 6.19, 6.49, 6.81, 7.15, 7.5, 7.87, 8.25, 8.66, 9.09, 9.53,
  ],
  E96: [
    1.0, 1.02, 1.05, 1.07, 1.1, 1.13, 1.15, 1.18, 1.21, 1.24, 1.27, 1.3, 1.33, 1.37, 1.4, 1.43, 1.47, 1.5, 1.54, 1.58, 1.62, 1.65, 1.69, 1.74, 1.78,
    1.82, 1.87, 1.91, 1.96, 2.0, 2.05, 2.1, 2.15, 2.21, 2.26, 2.32, 2.37, 2.43, 2.49, 2.55, 2.61, 2.67, 2.74, 2.8, 2.87, 2.94, 3.01, 3.09, 3.16, 3.24,
    3.32, 3.4, 3.48, 3.57, 3.65, 3.74, 3.83, 3.92, 4.02, 4.12, 4.22, 4.32, 4.42, 4.53, 4.64, 4.75, 4.87, 4.99, 5.11, 5.23, 5.36, 5.49, 5.62, 5.76,
    5.9, 6.04, 6.19, 6.34, 6.49, 6.65, 6.81, 6.98, 7.15, 7.32, 7.5, 7.68, 7.87, 8.06, 8.25, 8.45, 8.66, 8.87, 9.09, 9.31, 9.53, 9.76,
  ],
};

const PREFIXES: Record<string, number> = { p: -12, n: -9, u: -6, µ: -6, m: -3, k: 3, M: 6, G: 9 };
const NUMBER = String.raw`-?(?:\d+(?:\.\d*)?|\.\d+)(?:e-?\d+)?`;
const BOUND = new RegExp(`^(${NUMBER})([pnuµmkMG]?)$`);
const STEP = new RegExp(`^\\s*(${NUMBER}[pnuµmkMG]?)\\s*\\.\\.\\s*(${NUMBER}[pnuµmkMG]?)(?:\\s+step\\s+(${NUMBER}))?\\s*$`);
const SERIES = new RegExp(`^\\s*(E(?:6|12|24|48|96))\\(\\s*(${NUMBER}[pnuµmkMG]?)\\s*\\.\\.\\s*(${NUMBER}[pnuµmkMG]?)\\s*\\)\\s*$`);

/** A string that is meant as a compact range: a number followed by `..`, or an E-series. */
export const looksLikeRange = (text: string) => new RegExp(`^\\s*(${NUMBER}[pnuµmkMG]?\\s*\\.\\.|E\\d+\\()`).test(text);

/** The decimal places of `x` as written by JavaScript (`0.0022` → 4, `1e-7` → 7). */
function decimalsOf(x: number): number {
  const [mantissa, exponent] = String(x).split('e');
  const places = (mantissa.split('.')[1] ?? '').length - Number(exponent ?? 0);
  return Math.max(0, places);
}

/** `x` shifted by `power` decimal places, exactly as written: `shift(2.2, -3)` is 0.0022. */
const shift = (x: number, power: number) => Number(`${x}e${power}`);

/** A bound with an optional SI prefix: `10k` is 10000, `2.2m` 0.0022. */
export function siNumber(text: string): number {
  const match = BOUND.exec(text.trim());
  if (!match) throw new Error(`"${text}" is not a number (an SI prefix is allowed, a unit is not)`);
  const value = shift(Number(match[1]), PREFIXES[match[2]] ?? 0);
  if (!Number.isFinite(value)) throw new Error(`"${text}" is not a finite number`);
  return value;
}

/** Parses a compact range; throws an Error saying what is wrong with it. */
export function parseRange(text: string): Range {
  const series = SERIES.exec(text);
  if (series) {
    const range: Range = { kind: 'series', series: series[1] as SeriesName, from: siNumber(series[2]), to: siNumber(series[3]) };
    if (range.from <= 0) throw new Error(`${text}: an E-series starts above 0`);
    if (range.from > range.to) throw new Error(`${text}: the bounds are not in order`);
    if (!rangeValues(range).length) throw new Error(`${text}: no value of ${range.series} lies between the bounds`);
    return range;
  }
  if (/^\s*E\d+\(/.test(text)) throw new Error(`${text}: not an E-series range; write E6, E12, E24, E48 or E96 and its bounds, as E12(100..10k)`);
  const step = STEP.exec(text);
  if (!step) throw new Error(`"${text}" is not a range; write 1..4, 1..4 step 0.5 or E12(100..10k)`);
  const range: Range = { kind: 'step', from: siNumber(step[1]), to: siNumber(step[2]), step: step[3] === undefined ? 1 : Number(step[3]) };
  if (range.from > range.to) throw new Error(`${text}: the bounds are not in order`);
  if (!(range.step > 0)) throw new Error(`${text}: the step must be greater than 0`);
  const places = Math.max(decimalsOf(range.from), decimalsOf(range.to), decimalsOf(range.step));
  const [from, to, by] = [range.from, range.to, range.step].map((x) => Math.round(shift(x, places)));
  if ((to - from) % by !== 0) throw new Error(`${text}: the step ${range.step} does not divide the span from ${range.from} to ${range.to}`);
  if ((to - from) / by > 100_000) throw new Error(`${text}: more than 100 000 values`);
  return range;
}

/** Every value of a range, in order, each exactly as written (`0.1 + 0.2` comes out as 0.3). */
export function rangeValues(range: Range): number[] {
  if (range.kind === 'step') {
    const places = Math.max(decimalsOf(range.from), decimalsOf(range.to), decimalsOf(range.step));
    const [from, to, by] = [range.from, range.to, range.step].map((x) => Math.round(shift(x, places)));
    const values: number[] = [];
    for (let k = from; k <= to; k += by) values.push(shift(k, -places));
    return values;
  }
  const values: number[] = [];
  const lowest = Math.floor(Math.log10(range.from));
  const highest = Math.floor(Math.log10(range.to));
  for (let decade = lowest; decade <= highest; decade++)
    for (const base of E_SERIES[range.series]) {
      const value = Number(shift(base, decade).toPrecision(3));
      if (value >= range.from && value <= range.to) values.push(value);
    }
  return values;
}

/**
 * Every string in `loaded` meant as a range, parsed: an issue for each that isn't one. `file` is
 * where it is reported. Names (`scenario.current`) and lists are no strings of this kind.
 */
export function rangeIssues(loaded: Loaded, file: string): Issue[] {
  const issues: Issue[] = [];
  const visit = (node: unknown, path: DataPath) => {
    if (typeof node === 'string') {
      if (!looksLikeRange(node)) return;
      try {
        parseRange(node);
      } catch (error) {
        issues.push({ file, line: loaded.lineOf(path), message: (error as Error).message });
      }
    } else if (Array.isArray(node)) node.forEach((item, index) => visit(item, [...path, index]));
    else if (node && typeof node === 'object') for (const [key, value] of Object.entries(node)) visit(value, [...path, key]);
  };
  visit(loaded.data, []);
  return issues;
}
