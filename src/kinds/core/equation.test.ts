import { beforeAll, describe, expect, it } from 'vitest';
import { checkEquation, rightAnswer } from '../../check';
import { loadEngineForTests } from '../../test/engine';
import type { Check } from '../../worksheet/model';
import { solvedFor, solvedForm } from './equation';

beforeAll(loadEngineForTests);

describe('an equation solved for a symbol', () => {
  it('has the symbol alone on one side, however it is typed', () => {
    expect(solvedFor('R = \\frac{U}{I}', 'R')).toBe(true);
    expect(solvedFor('\\frac{U}{I}=R', 'R')).toBe(true);
    expect(solvedFor('R_{1} = \\frac{U}{I}', 'R_1')).toBe(true);
    expect(solvedFor('U = R\\cdot I', 'R')).toBe(false);
    expect(solvedFor('2R = \\frac{2U}{I}', 'R')).toBe(false);
    expect(solvedFor('\\frac{U}{I}', 'R')).toBe(false);
  });

  it('is written with the symbol on the left', () => {
    expect(solvedForm('\\frac{U}{I} = R', 'R')).toBe('R = \\frac{U}{I}');
    expect(solvedForm('U = R I', 'R')).toBeNull();
  });

  const wanted: Check<'equation'> = { type: 'equation', expected: ['U = R\\cdot I', 'R = \\frac{U}{I}'], solvedFor: 'R' };
  const context = { elements: [], solution: null };

  it('is right only so solved; holding but not solved, it says so', async () => {
    expect(await checkEquation(wanted, 'R = \\frac{U}{I}', context)).toEqual({ kind: 'right' });
    expect(await checkEquation(wanted, '\\frac{U}{I} = R', context)).toEqual({ kind: 'right' });
    expect(await checkEquation(wanted, 'U = R\\cdot I', context)).toEqual({ kind: 'notSolvedFor', symbol: 'R' });
    expect((await checkEquation(wanted, 'R = U\\cdot I', context)).kind).not.toBe('right');
  });

  it('gives as its right answer the first equation expected that is so solved', async () => {
    expect(await rightAnswer(wanted, context, 'en')).toBe('R = \\frac{U}{I}');
    expect(await rightAnswer({ ...wanted, solvedFor: undefined }, context, 'en')).toBe('U = R\\cdot I');
  });
});
