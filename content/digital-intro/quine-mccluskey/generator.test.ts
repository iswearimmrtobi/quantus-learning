import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation, rightAnswer } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { QUINE_MCCLUSKEY } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D31 Quine–McCluskey', () => {
  it('refuses the table with a round-one line left out', async () => {
    for (let k = 0; k < 6; k++) {
      const wanted = makeSheet(QUINE_MCCLUSKEY, `d31-${k}`, 'any').parts[0].stations[0].check as Check<'qmcTable'>;
      const right = (await rightAnswer(wanted, NONE, 'en')) as string[];
      expect(await checkStation(wanted, right, NONE)).toEqual({ kind: 'right' });
      expect((await checkStation(wanted, right.slice(1), NONE)).kind).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(QUINE_MCCLUSKEY);
