import { tex, type Amount } from '../generate/values';
import type { Localized } from '../texts';

/** The languages the worksheets are written in. */
export type Language = 'en' | 'de';

/** Drawn values as one language writes them in a text, LaTeX. */
export type Written<K extends string> = Record<K, string>;

/**
 * Writes texts that name drawn values: `say(v => `… ${v.I} …`, v => `… ${v.I} …`)` gives the text
 * in English and German, each with the values as that language writes them (`2.5` and `2{,}5`).
 */
export function writer<K extends string>(values: Record<K, Amount>) {
  const of = (language: Language) => Object.fromEntries(Object.entries<Amount>(values).map(([k, a]) => [k, tex(a, language)])) as Written<K>;
  const [en, de] = [of('en'), of('de')];
  return (english: (v: Written<K>) => string, german: (v: Written<K>) => string): Localized => ({ en: english(en), de: german(de) });
}

/** A drawn value as a text in both languages. */
export const written = (amount: Amount): Localized => ({ en: tex(amount, 'en'), de: tex(amount, 'de') });

/** The text with its first letter in capitals, as at the start of a sentence. */
/** Several texts as one, a sentence after the other. */
export const join = (...texts: Localized[]): Localized => ({ en: texts.map((t) => t.en).join(' '), de: texts.map((t) => t.de).join(' ') });

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
