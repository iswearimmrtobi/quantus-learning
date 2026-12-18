import { describe, expect, it } from 'vitest';
import type { Locales } from './locales';
import { textOf, type TextScope } from './texts';
import { fromData, number, word, type Value } from './values';

const locales: Locales = {
  languages: ['en', 'de'],
  fallback: 'de',
  files: {
    de: {
      ohm: {
        scenario: { toaster: { setting: 'Ein Toaster.', use: 'Er läuft an {u}.', device: { nom: 'das Heizelement', acc: 'das Heizelement', gender: 'n' } } },
        text: '{setting} {device.nom|capital} liegt an {u} und nimmt {i} auf.',
        rows: '{n} {n|one:Zeile|other:Zeilen}',
        gender: '{device.gender|m:seinen|f:ihren|n:seinen} Akku',
        math: '$\\sym{r} = \\frac{\\val{u}}{\\val{i}}$',
        list: '{p|list} und {p|equations}',
        use: '{setting} {use}',
        which: '{scenario|toaster:Toast|else:Anderes}',
        field: '{broken.r|symbol} bricht; {broken.r|equation}',
      },
    },
    en: { ohm: { scenario: { toaster: { setting: 'A toaster.', device: 'the heating element' } }, text: '{setting} {device.nom|capital} runs at {u}.' } },
  },
};

const values: Record<string, Value> = {
  u: number(230, { unit: 'V', symbol: 'U' }),
  i: number(0.0125, { unit: 'A' }),
  n: number(1),
  p: { kind: 'list', symbol: 'P_#', items: [number(47, { unit: 'Ω' }), number(47, { unit: 'Ω' }), number(4700, { unit: 'Ω' })] },
  variant: word('ui'),
  scenario: { kind: 'record', id: 'toaster', fields: {} },
  broken: { kind: 'record', id: 'R3', fields: { r: number(40, { unit: 'Ω', symbol: 'R_{3}' }) } },
};
const scope: TextScope = { locales, namespace: 'ohm', lookup: (name) => values[name], scenario: 'ohm.scenario.toaster' };

describe('the texts of a sheet', () => {
  it('fill values per language, grammar forms and the fallback', () => {
    expect(textOf(scope, 'text')).toEqual({
      en: 'A toaster. The heating element runs at $230\\,\\mathrm{V}$.',
      de: 'Ein Toaster. Das Heizelement liegt an $230\\,\\mathrm{V}$ und nimmt $12{,}5\\,\\mathrm{mA}$ auf.',
    });
  });
  it('fill the placeholders of a scenario text, too', () => {
    expect(textOf(scope, 'use')?.de).toBe('Ein Toaster. Er läuft an $230\\,\\mathrm{V}$.');
  });
  it('choose by a count or a word, and write lists', () => {
    expect(textOf(scope, 'rows')?.de).toBe('$1$ Zeile');
    expect(textOf(scope, 'gender')?.de).toBe('seinen Akku');
    expect(textOf(scope, 'which')?.de).toBe('Toast');
    expect(textOf(scope, 'math')?.de).toBe('$\\sym{r} = \\frac{230\\,\\mathrm{V}}{12{,}5\\,\\mathrm{mA}}$');
    expect(textOf(scope, 'list')?.en).toBe(
      '$47\\,\\mathrm{\\Omega}$, $47\\,\\mathrm{\\Omega}$ and $4{,}7\\,\\mathrm{k\\Omega}$ und $P_1 = P_2 = 47\\,\\mathrm{\\Omega}$ and $P_3 = 4.7\\,\\mathrm{k\\Omega}$'.replace('4{,}7', '4.7'),
    );
  });
  it('write a field by its own symbol', () => {
    expect(textOf(scope, 'field')?.de).toBe('$R_{3}$ bricht; $R_{3} = 40\\,\\mathrm{\\Omega}$');
  });
  it('take the shared texts of Given, Asked and Own from the app', () => {
    expect(textOf(scope, 'app.given.title')).toEqual({ en: 'What is given?', de: 'Was ist gegeben?' });
    expect(textOf(scope, 'app.own.hint.3')?.de).toBe('An jedem Widerstand verbindet das ohmsche Gesetz die drei.');
  });
  it('reads scenario data as values', () => {
    expect(fromData({ id: 'kettle', p: 2000, flag: true })).toEqual({ kind: 'record', id: 'kettle', fields: { p: number(2000), flag: number(1) } });
  });
});
