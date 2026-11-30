import { beforeAll, describe, expect, it } from 'vitest';
import type { Kirchhoff } from '@quantus/api';
import { check, checkStation, leadingNumber, rounded, solutionValue, type Context } from './check';
import type { ValueCheck } from './worksheet/model';
import { loadEngineForTests } from './test/engine';

beforeAll(loadEngineForTests);

const current: ValueCheck = { part: 'R1', quantity: 'current' };
const voltage: ValueCheck = { part: 'R1', quantity: 'voltage' };
const other: ValueCheck = { part: 'R2', quantity: 'current' };

/** A solution with only what `check` reads: the values at R1 and R2. */
const solution = {
  elements: [
    { id: 'R1', current: { result: '\\frac{2}{30}\\,\\mathrm{A}' }, voltage: { result: '2\\,\\mathrm{V}' } },
    { id: 'R2', current: { result: '\\frac{1}{30}\\,\\mathrm{A}' }, voltage: { result: '1\\,\\mathrm{V}' } },
  ],
} as unknown as Kirchhoff;
const context: Context = { elements: [], solution, others: [{ title: { en: 'I2' }, check: other }] };

describe('check', () => {
  it('takes the right value, in any prefix and with either sign', async () => {
    expect(await check('66.7mA', current, context)).toEqual({ kind: 'right' });
    expect(await check('0.0667A', current, context)).toEqual({ kind: 'right' });
    expect(await check('6.67e-2 A', current, context)).toEqual({ kind: 'right' });
    expect(await check('-2V', voltage, context)).toEqual({ kind: 'right' });
    expect(await check('2000mV', voltage, context)).toEqual({ kind: 'right' });
  });

  it('reads a decimal comma', async () => {
    expect(await check('0,0667A', current, context)).toEqual({ kind: 'right' });
    expect(await check('66,7 mA', current, context)).toEqual({ kind: 'right' });
  });

  it('turns down a wrong value', async () => {
    expect(await check('3V', voltage, context)).toEqual({ kind: 'wrong' });
    expect(await check('60mA', current, context)).toEqual({ kind: 'wrong' });
  });

  it('honours the task tolerance and an estimate within a factor', async () => {
    expect(await check('70mA', { ...current, tolerance: 0.1 }, context)).toEqual({ kind: 'right' });
    expect(await check('0.2A', { ...current, factor: 3 }, context)).toEqual({ kind: 'right' });
    expect(await check('0.3A', { ...current, factor: 3 }, context)).toEqual({ kind: 'wrong' });
  });

  it('checks against a fixed value', async () => {
    expect(await check('1500 mA', { expected: '1.5\\,\\mathrm{A}' }, context)).toEqual({ kind: 'right' });
  });

  it('diagnoses a missing unit', async () => {
    expect(await check('2', voltage, context)).toEqual({ kind: 'noUnit' });
  });

  it('diagnoses the wrong quantity', async () => {
    expect(await check('2A', voltage, context)).toEqual({ kind: 'dimension' });
  });

  it('diagnoses the wrong sign where the sign counts', async () => {
    expect(await check('-2V', { ...voltage, signed: true }, context)).toEqual({ kind: 'sign' });
    expect(await check('2V', { ...voltage, signed: true }, context)).toEqual({ kind: 'right' });
  });

  it('diagnoses a factor 1000', async () => {
    expect(await check('66.7A', current, context)).toEqual({ kind: 'prefix' });
    expect(await check('2mV', voltage, context)).toEqual({ kind: 'prefix' });
  });

  it('diagnoses a value rounded too coarsely', async () => {
    expect(await check('70mA', current, context)).toEqual({ kind: 'rounded' });
    expect(await check('0,07 A', current, context)).toEqual({ kind: 'rounded' });
  });

  it('diagnoses the value of another quantity asked for', async () => {
    expect(await check('33.3mA', current, context)).toEqual({ kind: 'swapped', with: { en: 'I2' } });
  });

  it('asks for the unit a conversion wants', async () => {
    expect(await check('66.7mA', { ...current, unit: 'A' }, context)).toEqual({ kind: 'unitAsked', unit: 'A' });
    expect(await check('0.0667A', { ...current, unit: 'A' }, context)).toEqual({ kind: 'right' });
  });

  it('passes on what Quantus cannot read', async () => {
    const verdict = await check('2V)(', voltage, context);
    expect(verdict.kind).toBe('unreadable');
    expect(verdict.kind === 'unreadable' && verdict.reason).toBeTruthy();
  });

  it('waits while there is no solution', async () => {
    expect(await check('2V', voltage, { elements: [], solution: null })).toEqual({ kind: 'waiting' });
  });
});

describe('leadingNumber', () => {
  it('counts significant digits', () => {
    expect(leadingNumber('70mA')).toEqual({ value: 70, digits: 1 });
    expect(leadingNumber('0,070 A')).toEqual({ value: 0.07, digits: 2 });
    expect(leadingNumber('66.7')).toEqual({ value: 66.7, digits: 3 });
    expect(leadingNumber('6.7e-2')).toEqual({ value: 0.067, digits: 2 });
    expect(leadingNumber('\\frac{2}{3}')).toBeNull();
  });
});

describe('rounded', () => {
  const precise = { result: '', value: '66.666666666666666667', unit: 'mA' };

  it('gives four significant digits in the language', () => {
    expect(rounded(precise, 'en')).toBe('66.67\\,\\mathrm{mA}');
    expect(rounded(precise, 'de')).toBe('66{,}67\\,\\mathrm{mA}');
  });

  it('falls back to the exact result, or nothing', () => {
    expect(rounded({ result: '2\\,\\mathrm{V}', value: null, unit: null }, 'en')).toBe('2\\,\\mathrm{V}');
    expect(rounded(null, 'en')).toBeNull();
  });
});

describe('own intermediate result (A11)', () => {
  it('checks the quantity the learner chose, not against other stations', async () => {
    expect(await checkStation({ type: 'own' }, { part: 'R2', quantity: 'voltage', value: '1V' }, context)).toEqual({ kind: 'right' });
    expect(await checkStation({ type: 'own' }, { part: 'R1', quantity: 'current', value: '33.3mA' }, context)).toEqual({ kind: 'wrong' });
  });

  it('names the value of the quantity chosen as the solution', async () => {
    expect(await solutionValue({ type: 'own' }, { part: 'R2', quantity: 'voltage', value: '' }, context, 'en')).toBe('1\\,\\mathrm{V}');
    expect(await solutionValue({ type: 'own' }, null, context, 'en')).toBeNull();
  });
});
