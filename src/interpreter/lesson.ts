import type { ExamGenerator } from '@sdk/exam';
import type { WorksheetGenerator } from '@sdk/model';
import type { PackJson } from '../format/build';
import { variantsOf, type Data } from '../format/lesson';
import { localesOf, localized, type Locales } from './locales';

/**
 * A lesson of the format 2 as the app lists it: its id, family, texts and variants; `make` draws
 * its sheet for a seed and a variant.
 */
export function lessonGenerator(pack: PackJson, id: string, data: Data, einfuehrung: boolean): WorksheetGenerator {
  const locales = lessonLocales(pack, data);
  const title = localized(locales, `${id}.title`) ?? { en: id };
  return {
    id,
    family: data.family as string,
    title,
    summary: localized(locales, `${id}.summary`) ?? { en: '' },
    languages: locales.languages,
    given: variantLabels(locales, id, data),
    make: () => {
      throw new Error(`${einfuehrung ? 'einfuehrung' : 'lessons'}/${id}.yaml: this app cannot draw lessons of the format 2 yet`);
    },
  };
}

/** An exam of the format 2 as the app lists it; offered once the lessons of its parts are done. */
export function examGenerator(pack: PackJson, id: string, data: Data, familyOf: Record<string, string>): ExamGenerator {
  const locales = lessonLocales(pack, data);
  const parts = Object.values((data.parts ?? {}) as Record<string, Data>);
  const families = [...new Set(parts.flatMap((part) => (typeof part.lesson === 'string' && familyOf[part.lesson] ? [familyOf[part.lesson]] : [])))];
  return {
    id,
    title: localized(locales, `${id}.title`) ?? { en: id },
    languages: locales.languages,
    families,
    make: () => {
      throw new Error(`exams/${id}.yaml: this app cannot draw exams of the format 2 yet`);
    },
  };
}

/** The locales of a lesson or exam: its own languages, else its pack's. */
export const lessonLocales = (pack: PackJson, data: Data): Locales => localesOf(pack, (data.languages as string[] | undefined) ?? (pack.pack.languages as string[]));

/** A lesson's variants with their labels (`<lesson>.variants.<id>`; its title for a lesson of one). */
export function variantLabels(locales: Locales, id: string, data: Data) {
  return Object.keys(variantsOf(data)).map((variant) => ({ id: variant, label: localized(locales, `${id}.variants.${variant}`) ?? localized(locales, `${id}.title`) ?? { en: variant } }));
}
