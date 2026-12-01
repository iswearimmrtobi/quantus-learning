import { num } from '../generate/values';
import type { Localized } from '../texts';
import type { Hint, Station } from '../worksheet/model';

/** Real ratings one can buy, in the order of size: what A21 offers to choose from. */

/** Circuit breakers of a house (B characteristic), amperes. */
export const BREAKERS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63];
/** Blade fuses of a car, amperes. */
export const BLADE_FUSES = [3, 5, 7.5, 10, 15, 20, 25, 30, 40];
/** Power ratings of resistors, watts. */
export const RESISTOR_WATTS = [0.125, 0.25, 0.5, 1, 2, 3, 5, 10, 25, 50];
/** Rated currents of plug-in power supplies, amperes. */
export const SUPPLY_AMPS = [0.5, 1, 1.5, 2, 3, 5, 6.5, 10, 15];
/** Rated powers of power supplies, watts. */
export const SUPPLY_WATTS = [10, 18, 36, 60, 100, 150, 240, 320, 480];
/** Cross-sections of copper cable, mm². */
export const CROSS_SECTIONS = [0.75, 1, 1.5, 2.5, 4, 6, 10, 16, 25];

/**
 * What a copper cable laid in a wall may carry, amperes, by its cross-section (simplified, as
 * schools teach it; the real rating depends on how it is laid and how many cores are loaded).
 */
export const CABLE_AMPS: Record<number, number> = { 0.75: 6, 1: 10, 1.5: 16, 2.5: 20, 4: 25, 6: 32, 10: 40, 16: 63, 25: 80 };

/** Up to five ratings around the first that reaches `need`: some below it, some above. */
export function around(ratings: number[], need: number, count = 5): number[] {
  const best = ratings.findIndex((r) => r >= need * (1 - 1e-9));
  if (best < 0) throw new Error(`No rating reaches ${need}.`);
  const from = Math.max(0, Math.min(best - 2, ratings.length - count));
  return ratings.slice(from, from + count);
}

/** A rating with its unit as a label, LaTeX, with the decimal comma in German. */
export const ratingLabel = (value: number, unit: string): Localized => ({ en: `${num(value, 'en')}\\,\\mathrm{${unit}}`, de: `${num(value, 'de')}\\,\\mathrm{${unit}}` });

interface Options {
  id: string;
  title: Localized;
  question: Localized;
  /** The ratings to choose among, and the least one that does: the smallest of those is right. */
  ratings: number[];
  need: number;
  /** The largest that may be taken, if one may be too large. */
  most?: number;
  unit: string;
  why: { low: Localized; high: Localized; best?: Localized };
  hints: [Hint, Hint, Hint];
  solution: Localized;
  cards?: string[];
  after?: string[];
}

/** A21: choose the smallest rating that meets the need, among real ones around it. */
export function componentStation(o: Options): Station {
  return {
    id: o.id,
    kind: 'A21',
    title: o.title,
    question: o.question,
    check: {
      type: 'component',
      options: around(o.ratings, o.need).map((value) => ({ id: String(value), label: ratingLabel(value, o.unit), value })),
      min: o.need,
      max: o.most,
      best: 'smallest',
      why: o.why,
    },
    hints: o.hints,
    solution: o.solution,
    cards: o.cards,
    after: o.after,
  };
}
