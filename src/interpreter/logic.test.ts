import { describe, expect, it } from 'vitest';
import { Random } from '@sdk/random';
import { canonicalDnf, covers, latex, essentials, minimalCover, minimalForm, ones, parse, primes } from '@sdk/logic';
import { loadEngineNow } from '../test/engine';
import type { Data } from '../format/lesson';
import { drawValues } from './draw-values';
import './forms';
import { cofactor, consensus, gateCost, type LogicValue } from './logic';
import { sheetOf } from './sheet';
import type { Locales } from './locales';

loadEngineNow();

const LESSON: Data = {
  id: 'kv',
  family: 'D26',
  variants: { three: { inputs: ['c', 'b', 'a'] }, four: { inputs: ['d', 'c', 'b', 'a'] } },
  values: {
    f: { 'logic-function': { inputs: 'inputs', ones: { three: '3..5', four: '5..9' } } },
    g: { 'logic-rows': { inputs: 'inputs', ones: [1, 3, 5], 'dont-cares': [7] } },
    h: { 'logic-expression': { inputs: ['c', 'b', 'a'], expression: 'c \\land b \\lor \\lnot a' } },
    e: { 'random-expression': { inputs: 'inputs', products: [2, 3], negate: 0.4 } },
    row: { 'row-of': 'f', value: 1 },
    at: { 'value-at': 'f', row: 'row' },
    n: { 'ones-count': 'f' },
    near: { neighbours: 'f', row: 'row' },
  },
  text: 'text',
  figure: { 'gate-circuit': 'h' },
  parts: [
    {
      title: 'part',
      stations: [
        { 'kv-fill': { id: 'fill', function: 'f', hints: ['h', 'h', 'h'] } },
        { expression: { id: 'dnf', function: 'f', form: 'minimal-dnf', hints: ['h', 'h', 'h'] } },
        { gates: { id: 'gates', function: 'h', palette: ['and', 'or', 'not'], hints: ['h', 'h', 'h'] } },
        { 'truth-table': { id: 'table', function: 'g', hints: ['h', 'h', 'h'] } },
      ],
    },
  ],
};
const LOCALES: Locales = {
  languages: ['en'],
  fallback: 'en',
  files: { en: { kv: { title: 'KV', text: '{f} is 1 in {f|ones}, {g|short}; row {row}.', part: 'Part', h: 'Hint', fill: { title: 'Fill', question: 'Fill it.' }, dnf: { title: 'DNF', question: 'Its DNF?' }, gates: { title: 'Gates', question: 'Build it.' }, table: { title: 'Table', question: 'Fill the table.' } } } },
};

describe('logic values', () => {
  it('draws functions at random, from rows and from an expression, and reads rows of them', () => {
    for (const seed of ['1', '2', '3', 'a', 'b']) {
      const { values } = drawValues(LESSON, 'kv', 'lessons/kv.yaml', 'four', new Random(seed));
      const f = (values.f as LogicValue).function;
      expect(f.inputs).toEqual(['d', 'c', 'b', 'a']);
      expect(ones(f).length).toBeGreaterThanOrEqual(5);
      expect(ones(f).length).toBeLessThanOrEqual(9);
      expect(values.at).toMatchObject({ kind: 'number', value: 1 });
      expect(values.n).toMatchObject({ value: ones(f).length });
      const row = (values.row as { value: number }).value;
      expect(f.values[row]).toBe('1');
      expect(values.near.kind === 'list' && values.near.items.map((item) => item.kind === 'number' && item.value)).toEqual([row ^ 8, row ^ 4, row ^ 2, row ^ 1].sort((p, q) => p - q));
      expect((values.g as LogicValue).function.values).toEqual(['0', '1', '0', '1', '0', '1', '0', '-', '0', '0', '0', '0', '0', '0', '0', '0']);
      expect((values.h as LogicValue).function.values).toEqual(['1', '0', '1', '0', '1', '0', '1', '1']);
      expect((values.e as LogicValue).expr?.op).toBe('or');
    }
  });

  it('builds the logic stations over them, with their examples, and writes them in texts', () => {
    const drawn = drawValues(LESSON, 'kv', 'lessons/kv.yaml', 'three', new Random('x'));
    const sheet = sheetOf(drawn, LOCALES, LESSON);
    const [fill, dnf, gates, table] = sheet.parts[0].stations;
    expect(fill).toMatchObject({ kind: 'A29', check: { type: 'kvFill' } });
    expect(dnf).toMatchObject({ kind: 'A31', check: { type: 'expression', form: 'minimalDnf' } });
    expect(gates).toMatchObject({ kind: 'A34', check: { type: 'gates', example: 'c \\land b \\lor \\lnot a' } });
    expect(table).toMatchObject({ kind: 'A25' });
    expect(sheet.logic).toMatchObject({ kind: 'logic', show: 'circuit', expression: 'c \\land b \\lor \\lnot a', caption: { en: 'The gate circuit: try its switches.' } });
    const kv = { ...LESSON, figure: { 'kv-map': 'f', caption: 'h' } };
    const table2 = sheetOf({ ...drawn, lesson: kv }, LOCALES, kv);
    expect(table2.logic).toMatchObject({ show: 'kmap', function: (drawn.values.f as LogicValue).function, caption: { en: 'Hint' } });
    expect(sheet.scenario.en).toMatch(/^\$.+\$ is 1 in [\d, and]+, \$\\Sigma m\(1, 3, 5\) \+ d\(7\)\$; row \$\d+\$\.$/);
  });
});

describe('what a function must have', () => {
  const draw = (require: unknown, seed: string, more: Data = {}) =>
    drawValues({ id: 'r', family: 'D27', values: { f: { 'logic-function': { inputs: ['d', 'c', 'b', 'a'], ones: '5..9', require, ...more } } }, parts: [] }, 'r', 'lessons/r.yaml', 'default', new Random(seed)).values.f as LogicValue;

  it('draws again until it has every requirement', () => {
    for (const seed of ['1', '2', '3', '4']) {
      const f = draw(['has-essentials', 'essentials-not-cover', 'prime-with-dash', { 'cofactors-differ': 'a' }], seed).function;
      const all = essentials(f);
      expect(all.length).toBeGreaterThan(0);
      expect(ones(f).every((row) => all.some((p) => covers(p, row)))).toBe(false);
      const [low, high] = [cofactor(f, 'a', 0), cofactor(f, 'a', 1)];
      expect(low.values.join('')).not.toBe(high.values.join(''));
      expect(minimalCover(draw([{ 'knf-blocks': 2 }], seed).function, 'knf').length).toBe(2);
      const g = draw(['minimal-cheaper', 'more-primes-than-cover'], seed).function;
      expect(gateCost(minimalForm(g, 'dnf'))).toBeLessThan(gateCost(canonicalDnf(g)));
      expect(primes(g).length).toBeGreaterThan(minimalCover(g).length);
      expect(draw(['has-consensus'], seed).kind).toBe('logic');
    }
  });

  it('names a requirement it does not know, and a fixed function without what it must have', () => {
    expect(() => draw(['blue'], '1')).toThrow(/no requirement blue/);
    const rows = { id: 'r', family: 'D27', values: { f: { 'logic-rows': { inputs: ['b', 'a'], ones: [1, 2], require: ['cover-larger-than-cell'] } } }, parts: [] };
    expect(() => drawValues(rows, 'r', 'lessons/r.yaml', 'default', new Random('1'))).toThrow(/no draw of 1000 met what it must/);
  });

  it('finds the consensus of two products and the cost of an expression', () => {
    expect(consensus('11-', '0-1')).toBe('-11');
    expect(consensus('11-', '00-')).toBeUndefined();
    expect(gateCost(parse('a \\land b \\lor \\lnot c'))).toBe(2 + 2 + 1);
  });
});

describe('derived logic values', () => {
  const LESSON: Data = {
    id: 'd',
    family: 'D28',
    tables: { operators: { rows: { and: { gate: 'and' }, or: { gate: 'or' }, not: { gate: 'not' } } } },
    values: {
      f: { 'logic-rows': { inputs: ['c', 'b', 'a'], ones: [1, 3, 5, 6, 7] } },
      e: { 'logic-expression': { inputs: ['c', 'b', 'a'], expression: '\\lnot (c \\land b) \\land a' } },
      p: { 'logic-expression': { inputs: ['c', 'b', 'a'], expression: 'c \\land b' } },
      q: { 'logic-expression': { inputs: ['c', 'b', 'a'], expression: '\\lnot c \\land a' } },
      min: { minimal: 'f', form: 'dnf' },
      minK: { minimal: 'f', form: 'knf' },
      can: { canonical: 'f' },
      pr: { primes: 'f' },
      ess: { essentials: 'f' },
      mt: { minterm: 'f', row: 5 },
      mx: { maxterm: 'f', row: 2 },
      out: { 'multiplied-out': 'e' },
      neg: { 'negations-in': 'e' },
      nand: { 'nand-only': 'f' },
      nor: { 'nor-only': 'f' },
      cof: { cofactor: 'f', input: 'c', value: 0 },
      con: { consensus: ['p', 'q'] },
      cost: { cost: 'min' },
      mut: { mutants: 'min', count: 2 },
      op: { table: 'operators', of: 'e' },
    },
    parts: [],
  };
  const { values } = drawValues(LESSON, 'd', 'lessons/d.yaml', 'default', new Random('1'), LESSON.tables as Record<string, Data>);
  const ex = (name: string) => latex((values[name] as LogicValue).expr!, 'logic');
  const fn = (name: string) => (values[name] as LogicValue).function.values.join('');
  const f = fn('f');

  it('gives the forms of a function, each the same function', () => {
    for (const name of ['min', 'minK', 'can', 'nand', 'nor']) expect(fn(name)).toBe(f);
    expect(ex('min')).toBe(latex(minimalForm((values.f as LogicValue).function), 'logic'));
    expect((values.min as LogicValue).fields?.cover).toMatchObject({ kind: 'list' });
    expect((values.can as LogicValue).fields?.short).toEqual({ kind: 'word', word: '$\\Sigma m(1, 3, 5, 6, 7)$' });
    expect((values.pr as { items: LogicValue[] }).items.map((t) => (t.fields?.pattern as { word: string }).word).sort()).toEqual(['--1', '11-']);
    expect((values.ess as { items: unknown[] }).items).toHaveLength(2);
    expect(ex('mt')).toBe(latex(parse('c \\land \\lnot b \\land a'), 'logic'));
    expect(ex('mx')).toBe(latex(parse('c \\lor \\lnot b \\lor a'), 'logic'));
  });

  it('works on expressions: multiplied out, negations in, cofactors, consensus, cost, mutants, its operator', () => {
    expect(fn('out')).toBe(fn('e'));
    expect(fn('neg')).toBe(fn('e'));
    expect(ex('neg')).not.toContain('\\overline{c');
    expect(fn('cof')).toBe('0101');
    expect(ex('con')).toBe(latex(parse('b \\land a'), 'logic'));
    expect(latex(((values.con as LogicValue).fields!.decoy as LogicValue).expr!, 'logic')).toBe(latex(parse('c \\land b \\land a'), 'logic'));
    expect(values.cost).toMatchObject({ value: 4, fields: { sum: { word: '2 + 2' } } });
    const mutants = (values.mut as { items: LogicValue[] }).items;
    expect(mutants).toHaveLength(2);
    for (const m of mutants) expect(m.function.values.join('')).not.toBe(f);
    expect(values.op).toMatchObject({ kind: 'record', id: 'and' });
  });
});
