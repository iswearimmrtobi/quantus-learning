import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation, rightAnswer } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { DESIGN } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D36 From words to a circuit', () => {
  it('refuses the table with its last row turned over', async () => {
    for (let k = 0; k < 8; k++) {
      const wanted = makeSheet(DESIGN, `d36-${k}`, 'any').parts[0].stations[0].check as Check<'truthTable'>;
      const right = (await rightAnswer(wanted, NONE, 'en')) as Record<string, string>;
      const last = `out:${wanted.function.values.length - 1}`;
      expect((await checkStation(wanted, { ...right, [last]: right[last] === '1' ? '0' : '1' }, NONE)).kind).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(DESIGN);
