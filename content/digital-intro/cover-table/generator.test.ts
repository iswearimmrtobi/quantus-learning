import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation, rightAnswer } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { cyclic } from '@sdk/logic';
import type { Check } from '@sdk/model';
import { COVER_TABLE } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D32 The cover table', () => {
  it('draws a cyclic table where asked', () => {
    for (let k = 0; k < 6; k++) {
      const wanted = makeSheet(COVER_TABLE, `d32-${k}`, 'cyclic').parts[1].stations[0].check as Check<'terms'>;
      expect(cyclic(wanted.function)).toBe(true);
    }
  });

  it('refuses a cover with a prime missing', async () => {
    for (const given of ['essentials', 'cyclic']) {
      const wanted = makeSheet(COVER_TABLE, `d32-${given}`, given).parts[1].stations[0].check as Check<'terms'>;
      const right = (await rightAnswer(wanted, NONE, 'en')) as string[];
      expect((await checkStation(wanted, right.slice(1), NONE)).kind).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(COVER_TABLE);
