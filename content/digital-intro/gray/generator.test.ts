import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { inBase } from '@sdk/bits';
import type { Check } from '@sdk/model';
import { GRAY_LESSON } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D14 Gray code', () => {
  it('refuses the plain binary word for the Gray code', async () => {
    for (let k = 0; k < 8; k++) {
      const wanted = makeSheet(GRAY_LESSON, `d14-${k}`, 'any').parts[0].stations[0].check as Check<'number'>;
      const binary = inBase(Number(wanted.value), 2, 4);
      const verdict = await checkStation(wanted, binary, NONE);
      // Only 0 and 1 are the same in both.
      if (Number(wanted.value) > 1) expect(verdict.kind, binary).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(GRAY_LESSON);
