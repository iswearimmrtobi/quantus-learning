import { expect, it } from 'vitest';

const locales = import.meta.glob<{ texts: Record<string, string> }>('../locales/*.json', { eager: true, import: 'default' });

it('gives every language the same texts as English', () => {
  const english = Object.keys(locales['../locales/en.json'].texts).sort();
  for (const [path, locale] of Object.entries(locales)) {
    expect(Object.keys(locale.texts).sort(), path).toEqual(english);
    for (const [key, text] of Object.entries(locale.texts)) expect(text.trim(), `${path}: ${key}`).not.toBe('');
  }
});
