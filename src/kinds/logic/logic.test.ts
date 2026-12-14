import { beforeAll, describe, expect, it } from 'vitest';
import type { LogicFunction } from '@sdk/checks';
import { checkStation, rightAnswer } from '../index';
import { loadEngineForTests } from '../../test/engine';
import type { Check } from '../../worksheet/model';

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
