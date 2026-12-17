import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation, rightAnswer } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { SHANNON_LESSON } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D35 Shannon expansion', () => {
  it('refuses the two cofactors swapped', async () => {
    for (const given of ['first', 'other']) {
      const sheet = makeSheet(SHANNON_LESSON, `d35-${given}`, given);
      const [zero, one] = sheet.parts[0].stations.map((s) => s.check as Check<'truthTable'>);
      const swapped = (await rightAnswer(one, NONE, 'en')) as Record<string, string>;
      expect((await checkStation(zero, swapped, NONE)).kind).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(SHANNON_LESSON);
