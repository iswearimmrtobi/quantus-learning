import { describe, expect, it } from 'vitest';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { COST_LESSON } from './generator';

describe('D34 Cost and delay', () => {
  it('makes the minimal DNF cheaper than the canonical one', () => {
    for (let k = 0; k < 12; k++) {
      const [canonical, minimal] = makeSheet(COST_LESSON, `d34-${k}`, 'any').parts[0].stations.map((s) => Number((s.check as Check<'number'>).value));
      expect(minimal).toBeLessThan(canonical);
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(COST_LESSON);
