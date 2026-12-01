import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { balancesOf, checkStation, type Context } from '../check';
import { ladder, part, series } from '../generate/circuit';
import { loadEngineForTests } from '../test/engine';
import { ready } from './answers';

beforeAll(loadEngineForTests);

/** 12 V with R1 = 1 kΩ, R3 = 2 kΩ in the middle, 6 V with R2 = 2 kΩ: 7.5 V across R3, the 6 V source is charged. */
const { elements } = ladder([
  series([part({ id: 'V1', kind: 'voltageSource', u: '12V' }), part({ id: 'R1', kind: 'resistor', r: '1k\\Omega' })]),
  part({ id: 'R3', kind: 'resistor', r: '2k\\Omega' }),
  series([part({ id: 'V2', kind: 'voltageSource', u: '6V' }), part({ id: 'R2', kind: 'resistor', r: '2k\\Omega' })]),
]);

let context: Context;
beforeAll(async () => {
  context = { elements, solution: await api.solveKirchhoff(toKirchhoffRequest(elements)) };
});

const table = { type: 'table' as const, rows: [{ part: 'R1', symbol: 'R_1' }, { part: 'R3', symbol: 'R_3' }], quantities: ['voltage' as const, 'current' as const, 'power' as const] };

describe('A12 the table', () => {
  it('is ready once every cell is filled', () => {
    expect(ready(table, { 'R1:voltage': '3.75V' })).toBe(false);
  });

  it('checks every cell as a value with its unit and names what is off', async () => {
    // R1: 4.5 V, 4.5 mA, 20.25 mW; R3: 7.5 V, 3.75 mA, 28.13 mW.
    const answer = {
      'R1:voltage': '4.5V',
      'R1:current': '4.5mA',
      'R1:power': '20.25mW',
      'R3:voltage': '7.5V',
      'R3:current': '3.75A',
      'R3:power': '4.5mA',
    };
    const verdict = await checkStation(table, answer, context);
    expect(verdict.kind).toBe('cells');
    if (verdict.kind !== 'cells') return;
    expect(Object.keys(verdict.cells)).toEqual(['R3:current', 'R3:power']);
    expect(verdict.cells['R3:current'].kind).toBe('prefix');
    expect(verdict.cells['R3:power'].kind).toBe('dimension');
    const right = { ...answer, 'R3:current': '3.75mA', 'R3:power': '28.13mW' };
    expect(await checkStation(table, right, context)).toEqual({ kind: 'right' });
  });
});

describe('A13 the power balance', () => {
  it('takes the charged source as negative power or as power taken', async () => {
    const ways = await balancesOf(context);
    expect(ways).toHaveLength(2);
    // The resistors take 20.25 + 1.125 + 28.125 = 49.5 mW, the net of the sources; the 12 V source alone gives 54 mW.
    const milliwatts = async (latex: string) => Number((await api.evaluate(`\\frac{${latex}}{1\\,\\mathrm{mW}}`)).value);
    expect(await milliwatts(ways![0].generated)).toBeCloseTo(49.5, 6);
    expect(await milliwatts(ways![1].generated)).toBeCloseTo(54, 6);
    for (const sum of ['49.5mW', '54mW']) expect(await checkStation({ type: 'balance' }, { generated: sum, consumed: sum }, context), sum).toEqual({ kind: 'right' });
  });

  it('says which sum is off', async () => {
    const verdict = await checkStation({ type: 'balance' }, { generated: '49.5mW', consumed: '52mW' }, context);
    expect(verdict.kind === 'cells' && Object.keys(verdict.cells)).toEqual(['consumed']);
  });
});
