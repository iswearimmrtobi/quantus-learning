/**
 * What a family's `scenarios.ts` is written with: plain data a lecturer can edit, one entry per
 * real situation, with its unit beside every number.
 */
import type { Random } from '@sdk/random';
import { capital, type Both } from '@sdk/text';
import { stepped } from '@sdk/values';

/** Values from `from` to `to` in steps of `step`; its unit is written beside it. */
export interface Range {
  from: number;
  to: number;
  step: number;
}

/** A value drawn from `range`. */
export const drawn = (random: Random, range: Range): number => stepped(random, range.from, range.to, range.step);

/**
 * How a German text names a thing, with its article: as subject (“der Heizdraht”), as object (“den
 * Heizdraht”) and where a voltage is (“am Heizdraht”).
 */
export interface NameForms {
  nominative: string;
  accusative: string;
  at: string;
}

/** A thing as the texts name it: in English with its article (“the heating wire”), in German in its forms. */
export interface Name {
  en: string;
  de: NameForms;
}

/** A name as the label of a frame: without its article, the first letter in capitals (“Heating wire”). */
export const label = (name: Name): Both => ({
  en: capital(name.en.replace(/^(the|a|an) /, '')),
  de: capital(name.de.nominative.replace(/^(der|die|das|ein|eine) /, '')),
});

/** A family's scenarios as its scenarios.ts lists them; each needs an id of its own. */
export function scenarios<S extends { id: string }>(list: S[]): S[] {
  const ids = list.map((s) => s.id);
  const twice = ids.filter((id, k) => ids.indexOf(id) !== k);
  if (twice.length) throw new Error(`Scenario ids used twice: ${twice.join(', ')}`);
  return list;
}
