import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation, faultFits } from '../check';
import { loop, parallel, part, series } from '../generate/circuit';
import { loadEngineForTests } from '../test/engine';
import { EMPTY_DRAWING } from './drawing';
import type { Reading } from './model';

beforeAll(loadEngineForTests);

const r = (id: string, ohms: number) => part({ id, kind: 'resistor', r: `${ohms}\\Omega` });

/** 12 V on three lamps of 10, 20 and 30 Ω in parallel: 2.2 A, 1.6 A with the 20 Ω one broken. */
const { elements } = loop(part({ id: 'V1', kind: 'voltageSource', u: '12V' }), parallel([r('R1', 10), r('R2', 20), r('R3', 30)]));

describe('A17 find the fault', () => {
  const readings: Reading[] = [{ part: 'V1', quantity: 'current', value: '1{,}6\\,\\mathrm{A}' }];

  it('finds the part whose fault gives the readings, and only that one', async () => {
    expect(await faultFits('R2', readings, elements)).toBe(true);
    for (const other of ['R1', 'R3', 'V1']) expect(await faultFits(other, readings, elements), other).toBe(false);
  });

  it('takes a reading of zero for a part taken out', async () => {
    const dark: Reading[] = [{ part: 'R2', quantity: 'current', value: '0\\,\\mathrm{A}' }, ...readings];
    expect(await faultFits('R2', dark, elements)).toBe(true);
  });

  it('knows a bridged part', async () => {
    // R1 and R2 in series: 0.4 A, 1.2 A with R2 bridged.
    const chain = loop(part({ id: 'V1', kind: 'voltageSource', u: '12V' }), series([r('R1', 10), r('R2', 20)])).elements;
    expect(await faultFits('R2', [{ part: 'V1', quantity: 'current', value: '1{,}2\\,\\mathrm{A}' }], chain)).toBe(true);
    expect(await faultFits('R1', [{ part: 'V1', quantity: 'current', value: '1{,}2\\,\\mathrm{A}' }], chain)).toBe(false);
  });

  it('checks the part tapped on the figure', async () => {
    const wanted = { type: 'fault' as const, readings, part: 'R2' };
    const context = { elements, solution: null };
    expect(await checkStation(wanted, { ...EMPTY_DRAWING, tapped: 'R2' }, context)).toEqual({ kind: 'right' });
    expect(await checkStation(wanted, { ...EMPTY_DRAWING, tapped: 'R3' }, context)).toEqual({ kind: 'notFault' });
  });
});
