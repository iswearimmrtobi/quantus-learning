import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { wordBits } from '@sdk/bits';
import type { Check } from '@sdk/model';
import { SIGNED_LESSON } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D12 Signed numbers', () => {
  it('refuses a negative number written in another representation', async () => {
    for (const given of ['signMagnitude', 'onesComplement', 'twosComplement']) {
      const wanted = makeSheet(SIGNED_LESSON, `d12-${given}`, given).parts[0].stations[0].check as Check<'number'>;
      const other = given === 'twosComplement' ? 'onesComplement' : 'twosComplement';
      const wrong = wordBits(Number(wanted.value), wanted.format.width!, other);
      expect((await checkStation(wanted, wrong, NONE)).kind, `${given} ${wrong}`).toBe('logic');
    }
  });

  it('takes the value read back with its sign', async () => {
    const wanted = makeSheet(SIGNED_LESSON, 'd12', 'twosComplement').parts[0].stations[1].check as Check<'number'>;
    expect(await checkStation(wanted, wanted.value, NONE)).toEqual({ kind: 'right' });
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(SIGNED_LESSON);
