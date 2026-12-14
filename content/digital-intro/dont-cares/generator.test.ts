import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { LogicBit } from '@sdk/checks';
import { minimalForm } from '@sdk/logic';
import type { Check } from '@sdk/model';
import { tex } from '../common';
import { DONT_CARES_LESSON } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D29 Don’t cares', () => {
  it('refuses the minimal DNF found with the don’t cares as 0', async () => {
    for (let k = 0; k < 8; k++) {
      const wanted = makeSheet(DONT_CARES_LESSON, `d29-${k}`, 'any').parts[1].stations[0].check as Check<'expression'>;
      const asZeros = { ...wanted.function, values: wanted.function.values.map((v) => (v === '-' ? '0' : v)) as LogicBit[] };
      const longer = tex(minimalForm(asZeros));
      if (longer !== wanted.example) expect((await checkStation(wanted, longer, NONE)).kind, longer).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(DONT_CARES_LESSON);
