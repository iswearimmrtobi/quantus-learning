import { beforeAll, describe, expect, it } from 'vitest';
import { checkEquation } from '../../check';
import { Random } from '../../generate/random';
import { loadEngineForTests } from '../../test/engine';
import { layOut, slotsOf, viewOf } from '../../worksheet/state';
import { drawnAndSolved, expectAllOnPhone } from '../family-tests';
import { TYPING_LESSON } from './typing';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `t2-${k}`);

describe('T2 Typing lines and formulas', () => {
  it('solves for every seed', async () => {
    for (const seed of SEEDS) await drawnAndSolved(TYPING_LESSON, seed, 'any');
  });

  it('asks Gegeben as typed lines and Gesucht, at its level 2', () => {
    const worksheet = TYPING_LESSON.make(new Random('x'), 'any');
    expect(worksheet.level).toBe(2);
    const kinds = slotsOf(layOut(worksheet, 'desktop', viewOf(2))).map((slot) => slot.station?.check.type);
    expect(kinds).toEqual(['given', 'asked', 'equation', 'value', 'value', 'own']);
  });

  it('takes the formula in other forms that are right', async () => {
    const { worksheet, elements, solution } = await drawnAndSolved(TYPING_LESSON, 'x', 'any');
    const context = { elements, solution };
    const station = worksheet.parts[1].stations[0];
    if (station.check.type !== 'equation') throw new Error('No A9 station.');
    for (const typed of ['I = \\frac{U}{R_1 + R_2}', 'U = I\\cdot(R_1+R_2)', 'I\\cdot R_1 + I\\cdot R_2 = U'])
      expect(await checkEquation(station.check, typed, context), typed).toMatchObject({ kind: 'right' });
    expect(await checkEquation(station.check, 'I = \\frac{U}{R_1}', context)).not.toMatchObject({ kind: 'right' });
  });

  it('loses no station on a phone', () => expectAllOnPhone(TYPING_LESSON.make(new Random('phone'), 'any')));
});
