import { LANGUAGES, type Language, type Localized } from '@sdk/text';
import type { Data } from '../format/lesson';

/**
 * The texts of a pack as the interpreter reads them: each language's locale file, and the
 * fallback shown where a language lacks a text (spec/pack.md § The fallback).
 */
export interface Locales {
  /** The languages of the app the texts are shown in: those of the pack (or lesson) the app has. */
  languages: Language[];
  /** The language shown where another lacks a text. */
  fallback: string;
  /** Each language's texts, nested by namespace. */
  files: Record<string, Data>;
}

/** The pack's languages the app shows, its fallback, its files. */
export function localesOf(pack: { pack: Data; locales: Record<string, Data> }, languages = pack.pack.languages as string[]): Locales {
  const fallback = languages.includes(pack.pack.fallback as string) ? (pack.pack.fallback as string) : languages[0];
  return { languages: LANGUAGES.filter((l) => languages.includes(l)), fallback, files: pack.locales };
}

/** What `key` (dotted, `ohm.scenario.toaster.device`) holds in `file`, or undefined. */
export function at(file: Data | undefined, key: string): unknown {
  let node: unknown = file;
  for (const step of key.split('.')) {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return undefined;
    node = (node as Data)[step];
  }
  return node;
}

/** What `key` holds in `language`, else in the fallback. */
export function textAt(locales: Locales, key: string, language: string): unknown {
  return at(locales.files[language], key) ?? at(locales.files[locales.fallback], key);
}

/** Whether `key` holds a text in any language. */
export const hasText = (locales: Locales, key: string) => Object.values(locales.files).some((file) => at(file, key) !== undefined);

/** A text as a string: a name with grammar forms as its first form, a list as its lines. */
export function plain(node: unknown): string | undefined {
  if (typeof node === 'string') return node;
  if (typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.join('\n');
  if (node && typeof node === 'object') return plain(Object.entries(node as Data).find(([k]) => k !== 'gender')?.[1]);
  return undefined;
}

/**
 * The text `key` in each of the languages shown, each written by `write` (placeholders filled);
 * a language that lacks it shows the fallback's. Undefined where no language has it.
 */
export function localized(locales: Locales, key: string, write: (text: string, language: Language) => string = (t) => t): Localized | undefined {
  const texts = locales.languages.flatMap((language) => {
    const text = plain(textAt(locales, key, language));
    return text === undefined ? [] : [[language, write(text, language)] as const];
  });
  return texts.length ? (Object.fromEntries(texts) as Localized) : undefined;
}
