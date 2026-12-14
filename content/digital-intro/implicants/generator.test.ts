import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation, rightAnswer } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { IMPLICANTS_LESSON } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D30 Implicants and prime implicants', () => {
  it('refuses the list with a prime implicant missing', async () => {
    for (const given of ['three', 'four']) {
      const wanted = makeSheet(IMPLICANTS_LESSON, `d30-${given}`, given).parts[1].stations[0].check as Check<'terms'>;
      const right = (await rightAnswer(wanted, NONE, 'en')) as string[];
      expect(await checkStation(wanted, right, NONE)).toEqual({ kind: 'right' });
      expect((await checkStation(wanted, right.slice(1), NONE)).kind).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(IMPLICANTS_LESSON);
