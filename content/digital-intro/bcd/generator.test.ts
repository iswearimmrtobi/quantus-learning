import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { inBase } from '@sdk/bits';
import type { Check } from '@sdk/model';
import { BCD_LESSON } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D15 BCD code', () => {
  it('refuses the binary number for its BCD word', async () => {
    for (let k = 0; k < 8; k++) {
      const wanted = makeSheet(BCD_LESSON, `d15-${k}`, 'any').parts[0].stations[0].check as Check<'number'>;
      const binary = inBase(Number(wanted.value), 2, wanted.format.width!);
      expect((await checkStation(wanted, binary, NONE)).kind, binary).not.toBe('right');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(BCD_LESSON);
