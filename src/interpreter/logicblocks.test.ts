import { describe, expect, it } from 'vitest';
import { Random } from '@sdk/random';
import type { Station } from '@sdk/model';
import { loadEngineNow } from '../test/engine';
import { sheetChecks } from '../test/family-tests';
import type { Data } from '../format/lesson';
import { drawValues } from './draw-values';
import './forms';
import type { Locales } from './locales';
import { sheetOf } from './sheet';

loadEngineNow();

const H = ['h', 'h', 'h'];
const INPUTS = ['c', 'b', 'a'];

const LESSON: Data = {
  id: 'logic',
  family: 'D30',
  tables: {
    operators: { rows: { and: { gate: 'and' }, or: { gate: 'or' }, xor: { gate: 'xor' }, nand: { gate: 'nand' } } },
    laws: { rows: { 'de-morgan': {}, distributive: {}, absorption: {} } },
  },
  values: {
    f: { 'logic-function': { inputs: INPUTS, ones: '3..5', require: ['prime-with-dash'] } },
    row: { 'row-of': 'f' },
    e: { 'logic-expression': { inputs: INPUTS, expression: 'c \\land b \\lor \\lnot c \\land a' } },
    p: { 'logic-expression': { inputs: INPUTS, expression: 'c \\land b' } },
    q: { 'logic-expression': { inputs: INPUTS, expression: '\\lnot c \\land a' } },
    law: { pick: ['de-morgan', 'absorption'] },
  },
  text: 'text',
  parts: [
    {
      title: 'part',
      stations: [
        { 'kv-neighbours': { id: 'near', row: 'row', function: 'f', hints: H } },
        { 'row-setting': { id: 'setting', row: 'row', inputs: INPUTS, hints: H } },
        { implicant: { id: 'implicant', function: 'f', hints: H } },
        { consensus: { id: 'consensus', pair: ['p', 'q'], hints: H } },
        { minterm: { id: 'minterm', function: 'f', row: 'row', hints: H } },
        { maxterm: { id: 'maxterm', function: 'f', row: 'row', hints: H } },
        { operator: { id: 'operator', expression: 'e', table: 'operators', count: 2, hints: H } },
        { law: { id: 'law', law: 'law', table: 'laws', count: 2, hints: H } },
        { gates: { id: 'gates', function: 'e', palette: ['and', 'or', 'not'], instead: 'choice', hints: H } },
      ],
    },
  ],
};

const ids = ['near', 'setting', 'implicant', 'consensus', 'minterm', 'maxterm', 'operator', 'law', 'gates'];
const EN = {
  logic: { title: 'Logic', text: 'Row {row} of {f|short}.', part: 'Part', h: 'Hint', ...Object.fromEntries(ids.map((id) => [id, { title: `T ${id}`, question: `Q ${id}?` }])) },
  table: {
    operators: { and: { nom: 'AND', ones: 'Only 1 for 11.' }, or: { nom: 'OR', ones: '1 unless 00.' }, xor: 'XOR', nand: 'NAND' },
    laws: { 'de-morgan': { nom: 'De Morgan', says: 'A negated AND is an OR of negations.' }, distributive: { nom: 'Distributive', says: 'AND distributes over OR.' }, absorption: { nom: 'Absorption', says: 'a ∨ a∧b = a.' } },
  },
};
const LOCALES: Locales = { languages: ['en', 'de'], fallback: 'en', files: { en: EN, de: EN } };

const sheet = (seed: string) => sheetOf(drawValues(LESSON, 'logic', 'lessons/logic.yaml', 'default', new Random(seed), LESSON.tables as Record<string, Data>), LOCALES, LESSON);
const choice = (stations: Station[], id: string) => {
  const check = stations.find((s) => s.id === id)!.check;
  if (check.type !== 'choice') throw new Error(`${id} is no choice`);
  return check;
};

describe('logic blocks', () => {
  const s = sheet('1');
  const stations = s.parts[0].stations;

  it('offers a row’s neighbours, all right, and the rows beside it that are not', () => {
    const check = choice(stations, 'near');
    expect(check.multiple).toBe(true);
    expect(check.options.filter((o) => o.right)).toHaveLength(3);
    for (const o of check.options.filter((o) => !o.right)) expect(o.why!.en).toMatch(/not neighbours/);
  });

  it('sets a row, offers a prime, a consensus, a row’s terms', () => {
    expect(choice(stations, 'setting').options.find((o) => o.right)!.text.en).toMatch(/^\$c = [01],\\ b = [01],\\ a = [01]\$$/);
    expect(choice(stations, 'implicant').options.map((o) => o.id).sort()).toContain('none');
    expect(choice(stations, 'consensus').options.find((o) => o.right)!.text.en).toBe('$b \\land a$');
    expect(choice(stations, 'minterm').options.find((o) => o.id === 'dual')!.why!.en).toMatch(/maxterm/);
    expect(choice(stations, 'maxterm').options.find((o) => o.id === 'dual')!.why!.en).toMatch(/minterm/);
  });

  it('offers an operator and a law among others, each with its text', () => {
    const operator = choice(stations, 'operator');
    expect(operator.options.find((o) => o.right)!.id).toBe('or');
    expect(operator.options).toHaveLength(3);
    const law = choice(stations, 'law');
    expect(law.options.filter((o) => !o.right).every((o) => o.why)).toBe(true);
  });

  it('offers the gates as a choice among mutants on a phone', () => {
    const gates = stations.find((st) => st.id === 'gates')!;
    expect(gates.devices).toEqual(['desktop', 'tablet']);
    expect(gates.instead?.kind).toBe('A6');
    const options = gates.instead!.check.type === 'choice' ? gates.instead!.check.options : [];
    expect(options.map((o) => o.logic?.latex)).toHaveLength(3);
    expect(new Set(options.map((o) => o.logic?.latex)).size).toBe(3);
  });
});

describe('logic block sheets', () => {
  for (const seed of ['1', '2', '3']) describe(`?seed=${seed}`, () => sheetChecks(sheet(seed)));
});
