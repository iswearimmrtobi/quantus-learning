import { expect } from 'vitest';
import { LANGUAGES, type Language, type Localized } from '@sdk/text';

const isLanguage = (key: string): key is Language => (LANGUAGES as readonly string[]).includes(key);

/** Every text in `value`, however deep: each object whose keys are all languages, each a string. */
export function textsIn(value: unknown, found: Localized[] = []): Localized[] {
  if (Array.isArray(value)) for (const item of value) textsIn(item, found);
  else if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (entries.length && entries.every(([key, text]) => isLanguage(key) && typeof text === 'string')) found.push(value as Localized);
    else for (const [, item] of entries) textsIn(item, found);
  }
  return found;
}

/** Every text in `value` is written in each of `languages`, none of them blank. */
export function expectLanguages(value: unknown, languages: readonly Language[], where: string) {
  for (const text of textsIn(value)) for (const language of languages) expect(text[language]?.trim(), `${where} ${language}: ${JSON.stringify(text)}`).toBeTruthy();
}
