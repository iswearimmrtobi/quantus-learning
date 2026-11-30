import { beforeAll, describe, expect, it } from 'vitest';
import type { Kirchhoff } from '@quantus/api';
import { check, roundedValue } from './check';
import type { ValueCheck } from './worksheet/model';
import { loadEngineForTests } from './test/engine';

beforeAll(loadEngineForTests);

const current: ValueCheck = { part: 'R1', quantity: 'current' };
const voltage: ValueCheck = { part: 'R1', quantity: 'voltage' };

/** A solution with only what `check` reads: the values at R1. */
const solution = { elements: [{ id: 'R1', current: { result: '\\frac{2}{30}\\,\\mathrm{A}' }, voltage: { result: '2\\,\\mathrm{V}' } }] } as unknown as Kirchhoff;

describe('check', () => {
  it('takes the right value, in any prefix and with either sign', async () => {
    expect(await check('66.7mA', current, solution)).toEqual({ kind: 'right' });
    expect(await check('0.0667A', current, solution)).toEqual({ kind: 'right' });
    expect(await check('-2V', voltage, solution)).toEqual({ kind: 'right' });
    expect(await check('2000mV', voltage, solution)).toEqual({ kind: 'right' });
  });

  it('reads a decimal comma', async () => {
    expect(await check('0,0667A', current, solution)).toEqual({ kind: 'right' });
    expect(await check('66,7 mA', current, solution)).toEqual({ kind: 'right' });
  });

  it('turns down a wrong value and one rounded too far', async () => {
    expect(await check('3V', voltage, solution)).toEqual({ kind: 'wrong' });
    expect(await check('70mA', current, solution)).toEqual({ kind: 'wrong' });
  });

  it('honours the task tolerance', async () => {
    expect(await check('70mA', { ...current, tolerance: 0.1 }, solution)).toEqual({ kind: 'right' });
  });

  it('names a unit that does not fit, or none', async () => {
    expect(await check('2A', voltage, solution)).toEqual({ kind: 'unit' });
    expect(await check('2', voltage, solution)).toEqual({ kind: 'unit' });
  });

  it('passes on what Quantus cannot read', async () => {
    const verdict = await check('2V)(', voltage, solution);
    expect(verdict.kind).toBe('unreadable');
    expect(verdict.kind === 'unreadable' && verdict.reason).toBeTruthy();
  });

  it('waits while there is no solution', async () => {
    expect(await check('2V', voltage, null)).toEqual({ kind: 'waiting' });
  });
});

describe('roundedValue', () => {
  const precise = { elements: [{ id: 'R1', current: { result: '', value: '66.666666666666666667', unit: 'mA' } }] } as unknown as Kirchhoff;

  it('gives four significant digits in the language', () => {
    expect(roundedValue(current, precise, 'en')).toBe('66.67\\,\\mathrm{mA}');
    expect(roundedValue(current, precise, 'de')).toBe('66{,}67\\,\\mathrm{mA}');
  });

  it('falls back to the exact result, or nothing', () => {
    expect(roundedValue(voltage, solution, 'en')).toBe('2\\,\\mathrm{V}');
    expect(roundedValue(voltage, null, 'en')).toBeNull();
  });
});
