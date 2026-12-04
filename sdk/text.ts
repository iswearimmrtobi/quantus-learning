import { tex, type Amount } from '@sdk/values';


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

/**
 * The same text in both languages, such as a formula; or a text made per language,
 * `both((language) => …)`.
 */
export const both = (text: string | ((language: Language) => string)): Both =>
  typeof text === 'string' ? { en: text, de: text } : { en: text('en'), de: text('de') };

/** Several texts as one, a sentence after the other. */
export const join = (...texts: Both[]): Both => ({ en: texts.map((t) => t.en).join(' '), de: texts.map((t) => t.de).join(' ') });

/** The text with its first letter in capitals, as at the start of a sentence. */
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Drawn values as one language writes them in a text, LaTeX. */
export type Written<K extends string> = Record<K, string>;

/**
 * Writes texts that name drawn values: `say((v) => `… ${v.I} …`, (v) => `… ${v.I} …`)` gives the
 * text in English and German, each with the values as that language writes them (`2.5` and
 * `2{,}5`); `say.value('I')` gives one of them alone, as Gegeben lists it.
 */
export interface Say<K extends string> {
  (english: (v: Written<K>) => string, german: (v: Written<K>) => string): Both;
  value(key: K): Both;
}

/** A `Say` for the drawn values, by the keys the texts use. */
export function writer<K extends string>(values: Record<K, Amount>): Say<K> {
  const of = (language: Language) => Object.fromEntries(Object.entries<Amount>(values).map(([k, a]) => [k, tex(a, language)])) as Written<K>;
  const [en, de] = [of('en'), of('de')];
  const say = (english: (v: Written<K>) => string, german: (v: Written<K>) => string): Both => ({ en: english(en), de: german(de) });
  return Object.assign(say, { value: (key: K): Both => ({ en: en[key], de: de[key] }) });
}

/** A drawn value as a text in both languages. */
export const value = (amount: Amount): Both => ({ en: tex(amount, 'en'), de: tex(amount, 'de') });
