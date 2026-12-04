
/** The languages a lesson may be written in. */
export const LANGUAGES = ['en', 'de'] as const;
export type Language = (typeof LANGUAGES)[number];

/**
 * A text in the languages its lesson is written in (`languages`): English, German or both. A
 * language it lacks is shown in the other one.
 */
export type Localized = { en: string; de?: string } | { en?: string; de: string };

/** `localized` in `language`, or where it lacks that, in a language it has. */
export const text = (localized: Localized, language: string): string =>
  localized[language as Language] ?? localized.en ?? localized.de ?? '';

/** A text in English and German, as a lesson written in both gives each of its texts. */
export type Both = { en: string; de: string };
