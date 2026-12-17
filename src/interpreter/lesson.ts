import type { Exam, ExamGenerator } from '@sdk/exam';
import type { Worksheet, WorksheetGenerator } from '@sdk/model';
import type { Random } from '@sdk/random';
import type { PackJson } from '../format/build';
import { variantsOf, type Data } from '../format/lesson';
import { localesOf, localized, type Locales } from './locales';

/**
 * How lessons and exams are drawn: the interpreter (./draw.ts), which the app hands the subject.
 * Without it a subject has only what lists it, as the pack build needs to draw its world map.
 */
export interface Drawing {
  lesson(pack: PackJson, id: string, data: Data, random: Random, variant: string, einfuehrung: boolean): Worksheet;
  exam(pack: PackJson, id: string, data: Data, random: Random): Exam;
}

const NOT_DRAWN = (what: string) => () => {
  throw new Error(`${what} is not drawn here`);
};

/**
 * A lesson of the format 2 as the app lists it: its id, family, texts and variants; `make` draws
 * its sheet for a seed and a variant.
 */
export function lessonGenerator(pack: PackJson, id: string, data: Data, einfuehrung: boolean, drawing?: Drawing): WorksheetGenerator {
  const locales = lessonLocales(pack, data);
  const title = localized(locales, `${id}.title`) ?? { en: id };
  return {
    id,
    family: data.family as string,
    title,
    summary: localized(locales, `${id}.summary`) ?? { en: '' },
    languages: locales.languages,
    given: variantLabels(locales, id, data),
    make: drawing ? (random, variant) => drawing.lesson(pack, id, data, random, variant, einfuehrung) : NOT_DRAWN(`${einfuehrung ? 'einfuehrung' : 'lessons'}/${id}.yaml`),
  };
}

/** An exam of the format 2 as the app lists it; offered once the lessons of its parts are done. */
export function examGenerator(pack: PackJson, id: string, data: Data, familyOf: Record<string, string>, drawing?: Drawing): ExamGenerator {
  const locales = lessonLocales(pack, data);
  const parts = Object.values((data.parts ?? {}) as Record<string, Data>);
  const families = [...new Set(parts.flatMap((part) => (typeof part.lesson === 'string' && familyOf[part.lesson] ? [familyOf[part.lesson]] : [])))];
  return {
    id,
    title: localized(locales, `${id}.title`) ?? { en: id },
    languages: locales.languages,
    families,
    make: drawing ? (random) => drawing.exam(pack, id, data, random) : NOT_DRAWN(`exams/${id}.yaml`),
  };
}

/** The locales of a lesson or exam: its own languages, else its pack's. */
export const lessonLocales = (pack: PackJson, data: Data): Locales => localesOf(pack, (data.languages as string[] | undefined) ?? (pack.pack.languages as string[]));

/** A lesson's variants with their labels (`<lesson>.variants.<id>`; its title for a lesson of one). */
export function variantLabels(locales: Locales, id: string, data: Data) {
  return Object.keys(variantsOf(data)).map((variant) => ({ id: variant, label: localized(locales, `${id}.variants.${variant}`) ?? localized(locales, `${id}.title`) ?? { en: variant } }));
}
