import { createContext, useContext } from 'react';
import { useT } from '@quantus/i18n';
import { withNames } from './worksheet/names';
import english from '../locales/en.json';

/** The learning app's texts, one file per language in `locales/`, like Quantus's in `quantus/locales`. */
interface Locale {
  texts: Record<string, string>;
}

/** Every file of `locales/`, by its code (`en`, `de`). */
const LOCALES: Record<string, Locale> = Object.fromEntries(
  Object.entries(import.meta.glob<Locale>('../locales/*.json', { eager: true, import: 'default' })).map(([path, locale]) => [
    path.slice(path.lastIndexOf('/') + 1, -'.json'.length),
    locale,
  ]),
);

export type LearnKey = keyof typeof english.texts;

export function useLearnT() {
  const { language } = useT();
  const texts = LOCALES[language]?.texts ?? english.texts;
  // English where the language lacks a text.
  return (key: LearnKey, values: Record<string, string> = {}) =>
    (texts[key] || english.texts[key]).replace(/\{(\w+)\}/g, (match, name: string) => values[name] ?? match);
}

/** A text given in several languages, as the lessons give theirs. */
export type Localized = Record<string, string> & { en: string };

/** The names of quantities on the worksheet, the learner's where they gave one, by key. */
export const NamesContext = createContext<Record<string, string>>({});

/** A text in the language set, with `\sym{key}` written as the quantity's name. */
export function useLocalized() {
  const { language } = useT();
  const names = useContext(NamesContext);
  return (text: Localized) => withNames(text[language] ?? text.en, names);
}
