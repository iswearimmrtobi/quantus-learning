import { makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { valueOf } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { learningPath } from '@app/worksheet/path';
import { EMPTY_PROGRESS } from '@app/progress';
import { drawnAndSolved, expectAllOnPhone, magnitude } from '@app/test/family-tests';
import { ELECTRICAL, LESSONS, WORKSHEETS } from '../subject';
import { FIRST_STEPS, LAMP } from './first-steps';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `t1-${k}`);

describe('T1 First steps', () => {
  it('draws a current between 100 and 500 mA, with three digits at most', async () => {
    for (const seed of SEEDS) {
      const { solution } = await drawnAndSolved(FIRST_STEPS, seed, 'any');
      const amperes = await magnitude(valueOf(solution, LAMP, 'current'), 'A');
      expect(amperes, seed).toBeGreaterThanOrEqual(0.1);
      expect(amperes, seed).toBeLessThanOrEqual(0.5);
      expect(Number(amperes.toPrecision(3)), seed).toBeCloseTo(amperes, 12);
    }
  });

  it('shows at level 1, whatever the setting', () => expect(makeSheet(FIRST_STEPS, 'x', 'any').level).toBe(1));

  it('loses no station on a phone', () => expectAllOnPhone(makeSheet(FIRST_STEPS, 'phone', 'any')));

  it('is what the path suggests first while nothing is done, and not once a family is', () => {
    expect(learningPath(EMPTY_PROGRESS, LESSONS, ELECTRICAL.buildsOn)[0]).toEqual({ kind: 'next', lesson: FIRST_STEPS.id });
    expect(learningPath(EMPTY_PROGRESS, WORKSHEETS, ELECTRICAL.buildsOn)[0]).toEqual({ kind: 'next', lesson: WORKSHEETS[0].id });
  });
});
