import { beforeAll, describe, expect, it } from 'vitest';
import type { LogicFunction } from '@sdk/checks';
import { checkStation, emptyAnswer, rightAnswer } from '../index';
import { loadEngineForTests } from '../../test/engine';
import type { Check, LogicDrawing } from '../../worksheet/model';

beforeAll(loadEngineForTests);

const context = { elements: [], solution: null };
/** b ∧ ¬a over (b, a): 1 in row 2 only. */
const AND_NOT: LogicFunction = { inputs: ['b', 'a'], values: ['0', '0', '1', '0'] };

describe('A25 truth table', () => {
  const wanted: Check<'truthTable'> = { type: 'truthTable', function: AND_NOT, columns: [{ latex: '\\neg a' }], given: ['out:0'] };

  it('is right cell by cell, the given ones left out', async () => {
    const right = (await rightAnswer(wanted, context, 'en')) as Record<string, string>;
    expect(right).toMatchObject({ '0:0': '1', '0:1': '0', 'out:2': '1', 'out:3': '0' });
    expect(await checkStation(wanted, right, context)).toEqual({ kind: 'right' });
  });

  it('names the wrong cells', async () => {
    const right = (await rightAnswer(wanted, context, 'en')) as Record<string, string>;
    const verdict = await checkStation(wanted, { ...right, 'out:2': '0' }, context);
    expect(verdict).toMatchObject({ kind: 'logic', wrong: ['out:2'] });
  });
});

describe('A26 number in a base', () => {
  const wanted: Check<'number'> = { type: 'number', value: '-3', format: { base: 2, width: 4, representation: 'twosComplement' } };

  it('reads the digits in the format', async () => {
    expect(await rightAnswer(wanted, context, 'en')).toBe('1101');
    expect(await checkStation(wanted, '1101', context)).toEqual({ kind: 'right' });
  });

  it('says what number other digits are, and asks for the whole word', async () => {
    expect(await checkStation(wanted, '1011', context)).toMatchObject({ kind: 'logic', key: 'number.value', values: { value: '-5' } });
    expect(await checkStation({ ...wanted, value: '3' }, '11', context)).toMatchObject({ kind: 'logic', key: 'number.width' });
    expect((await checkStation(wanted, '12', context)).kind).toBe('unreadable');
  });
});

describe('A29, A30 KV map', () => {
  /** c, b, a: 1 where b is 1, a don't care in row 0. */
  const f: LogicFunction = { inputs: ['c', 'b', 'a'], values: ['-', '0', '1', '1', '0', '0', '1', '1'] };

  it('fills the map cell by cell', async () => {
    const wanted: Check<'kvFill'> = { type: 'kvFill', function: f, given: [0] };
    const right = (await rightAnswer(wanted, context, 'en')) as Record<string, string>;
    expect(await checkStation(wanted, right, context)).toEqual({ kind: 'right' });
    expect(await checkStation(wanted, { ...right, 5: '1' }, context)).toMatchObject({ kind: 'logic', wrong: ['5'] });
  });

  it('takes the minimal blocks, and says what is wrong with others', async () => {
    const wanted: Check<'kvBlocks'> = { type: 'kvBlocks', function: f, form: 'dnf', minimal: true };
    const right = (await rightAnswer(wanted, context, 'en')) as string[];
    expect(await checkStation(wanted, right, context)).toEqual({ kind: 'right' });
    expect(await checkStation(wanted, ['[2,3]', '[6,7]'], context)).toMatchObject({ kind: 'logic', key: 'kv.grow' });
    expect(await checkStation(wanted, ['[1,3]', '[2,6]', '[3,7]'], context)).toMatchObject({ kind: 'logic', key: 'kv.wrongValue' });
    expect(await checkStation(wanted, ['[2,3]'], context)).toMatchObject({ kind: 'logic', key: 'kv.uncovered' });
  });
});

describe('A31 logic expression', () => {
  /** c, b, a: the minterms 1, 3, 6, 7, minimal c b + ¬c a. */
  const f: LogicFunction = { inputs: ['c', 'b', 'a'], values: ['0', '1', '0', '1', '0', '0', '1', '1'] };
  const wanted: Check<'expression'> = { type: 'expression', function: f, form: 'minimalDnf', example: 'f = c \\land b \\lor \\lnot c \\land a' };

  it('takes the example, with its name or without', async () => {
    expect(await checkStation(wanted, wanted.example, context)).toEqual({ kind: 'right' });
    expect(await checkStation(wanted, 'c \\land b \\lor \\lnot c \\land a', context)).toEqual({ kind: 'right' });
  });

  it('names the rows of another function, and a form not asked', async () => {
    expect(await checkStation(wanted, 'c \\land b', context)).toMatchObject({ kind: 'logic', key: 'expr.rows', values: { rows: '1, 3' } });
    expect(await checkStation(wanted, 'c b a \\lor c b \\lnot a \\lor \\lnot c a', context)).toMatchObject({ kind: 'logic', key: 'expr.form.minimalDnf' });
  });
});

describe('A32 terms', () => {
  /** c, b, a: the minterms 1, 3, 6, 7; primes c b, ¬c a, b a (b a not essential). */
  const f: LogicFunction = { inputs: ['c', 'b', 'a'], values: ['0', '1', '0', '1', '0', '0', '1', '1'] };

  it('takes all the prime implicants, and names a missing or wrong one', async () => {
    const wanted: Check<'terms'> = { type: 'terms', function: f, form: 'dnf', asked: 'primes' };
    const right = (await rightAnswer(wanted, context, 'en')) as string[];
    expect(right).toHaveLength(3);
    expect(await checkStation(wanted, right, context)).toEqual({ kind: 'right' });
    expect(await checkStation(wanted, right.slice(1), context)).toMatchObject({ kind: 'logic', key: 'terms.missing.one' });
    expect(await checkStation(wanted, [...right.slice(1), 'c \\land b \\land a'], context)).toMatchObject({ kind: 'logic', key: 'terms.notPrime', wrong: ['2'] });
  });

  it('takes only the essential ones when they are asked', async () => {
    const wanted: Check<'terms'> = { type: 'terms', function: f, form: 'dnf', asked: 'essentials' };
    expect(await rightAnswer(wanted, context, 'en')).toHaveLength(2);
    expect(await checkStation(wanted, ['b \\land a'], context)).toMatchObject({ kind: 'logic', key: 'terms.notEssential' });
  });
});

describe('A33 Quine–McCluskey table', () => {
  /** c, b, a: the minterms 1, 3, 6, 7. */
  const f: LogicFunction = { inputs: ['c', 'b', 'a'], values: ['0', '1', '0', '1', '0', '0', '1', '1'] };
  const wanted: Check<'qmcTable'> = { type: 'qmcTable', function: f };

  it('takes the engine table, group, pattern and tick', async () => {
    const right = (await rightAnswer(wanted, context, 'en')) as string[];
    expect(right).toContain('0|1|001|1');
    expect(right).toContain('1|1|0-1|0');
    expect(await checkStation(wanted, right, context)).toEqual({ kind: 'right' });
  });

  it('names a wrong tick, a wrong group and a term too many', async () => {
    const right = (await rightAnswer(wanted, context, 'en')) as string[];
    const at = right.indexOf('0|1|001|1');
    expect(await checkStation(wanted, right.map((l, k) => (k === at ? '0|1|001|0' : l)), context)).toMatchObject({ kind: 'logic', key: 'qmc.ticks', wrong: [String(at)] });
    expect(await checkStation(wanted, right.map((l, k) => (k === at ? '0|2|001|1' : l)), context)).toMatchObject({ kind: 'logic', key: 'qmc.groups' });
    expect(await checkStation(wanted, [...right, '0|1|100|0'], context)).toMatchObject({ kind: 'logic', key: 'qmc.extra' });
  });
});

describe('A34 gate circuit', () => {
  /** b, a: NAND. */
  const f: LogicFunction = { inputs: ['b', 'a'], values: ['1', '1', '1', '0'] };
  const wanted: Check<'gates'> = { type: 'gates', function: f, palette: ['nand'], maxGates: 1, example: 'b \\uparrow a' };

  it('takes the example drawn, and starts with the switches and the lamp', async () => {
    const right = (await rightAnswer(wanted, context, 'en')) as LogicDrawing;
    expect(right.logic.filter((p) => p.kind === 'gate')).toHaveLength(1);
    expect(await checkStation(wanted, right, context)).toEqual({ kind: 'right' });
    const empty = emptyAnswer(wanted) as LogicDrawing;
    expect(empty.logic.map((p) => p.name)).toEqual(['b', 'a', 'f']);
  });

  it('says where the lamp is wrong, and what the task does not allow', async () => {
    const and = (await rightAnswer({ ...wanted, palette: ['and'], example: 'b \\land a' }, context, 'en')) as LogicDrawing;
    expect(await checkStation(wanted, and, context)).toMatchObject({ kind: 'logic', key: 'gates.rows' });
    const nand = (await rightAnswer({ ...wanted, palette: ['and', 'not'], example: '\\lnot (b \\land a)' }, context, 'en')) as LogicDrawing;
    expect(await checkStation(wanted, nand, context)).toMatchObject({ kind: 'logic', key: 'gates.palette' });
  });
});

describe('A35 bit row', () => {
  /** 0110 + 0011 = 1001 in 4-bit two's complement: 6 + 3 overflows, c = 0, v = 1. */
  const wanted: Check<'bitRow'> = { type: 'bitRow', a: '0110', b: '0011', operation: 'add', width: 4, representation: 'twosComplement', asked: ['carries', 'result', 'flags'] };

  it('takes the carries, bits and flags of Basis-N', async () => {
    const right = (await rightAnswer(wanted, context, 'en')) as Record<string, string>;
    expect(right).toMatchObject({ 'result:0': '1', 'result:3': '1', c: '0', v: '1', 'carry:0': '1' });
    expect(await checkStation(wanted, right, context)).toEqual({ kind: 'right' });
    expect(await checkStation(wanted, { ...right, v: '0' }, context)).toMatchObject({ kind: 'logic', wrong: ['v'] });
  });
});
