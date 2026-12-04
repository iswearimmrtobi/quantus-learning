import { expect, it } from 'vitest';
import { languagesOf } from '@sdk/subject';
import { text } from '@sdk/text';

it('shows a text in the language set, or where it lacks that, in the one it has', () => {
  expect(text({ en: 'Current', de: 'Strom' }, 'de')).toBe('Strom');
  expect(text({ en: 'Current' }, 'de')).toBe('Current');
  expect(text({ de: 'Strom' }, 'en')).toBe('Strom');
  expect(text({ en: 'Current', de: 'Strom' }, 'fr')).toBe('Current');
});

it('takes a lesson\'s languages from the lesson, else its subject, else both', () => {
  expect(languagesOf({ languages: ['de'] }, { languages: ['en'] })).toEqual(['en']);
  expect(languagesOf({ languages: ['de'] }, {})).toEqual(['de']);
  expect(languagesOf({})).toEqual(['en', 'de']);
});
