import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { inBase } from '@sdk/bits';
import type { Check } from '@sdk/model';
import { TO_BASE } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D8 Decimal to base B', () => {
  it('draws values that fit the digits', () => {
    for (const s of SCENARIOS) expect(s.values.to, s.id).toBeLessThan(s.base ** s.places);
  });

  it('refuses the remainders read the wrong way round', async () => {
    for (let k = 0; k < 8; k++) {
      const wanted = makeSheet(TO_BASE, `d8-${k}`, 'any').parts[1].stations[0].check as Check<'number'>;
      const right = inBase(Number(wanted.value), wanted.format.base, 1);
      const reversed = [...right].reverse().join('');
      if (reversed === right) continue;
      expect((await checkStation(wanted, reversed.padEnd(right.length, '0'), NONE)).kind, reversed).not.toBe('right');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(TO_BASE);
