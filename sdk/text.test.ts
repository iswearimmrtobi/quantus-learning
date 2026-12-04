import { expect, it } from 'vitest';
import { languagesOf } from '@sdk/subject';
import { both, capital, text, value, writer } from '@sdk/text';
import { volts } from '@sdk/values';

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

it('writes a text with drawn values as each language writes them', () => {
  const say = writer({ u: volts(2.5) });
  const said = say((v) => `at $${v.u}$`, (v) => `an $${v.u}$`);
  expect(said.en).toContain('2.5');
  expect(said.de).toContain('2{,}5');
  expect(say.value('u')).toEqual(value(volts(2.5)));
  expect(both((language) => language)).toEqual({ en: 'en', de: 'de' });
  expect(both('$U$')).toEqual({ en: '$U$', de: '$U$' });
  expect(capital('the wire')).toBe('The wire');
});
