import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { canonicalKnf } from '@sdk/logic';
import type { Check } from '@sdk/model';
import { tex } from '../common';
import { KV_KNF } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D28 Minimal KNF with the KV map', () => {
  it('refuses the canonical KNF where the minimal one is asked', async () => {
    for (let k = 0; k < 8; k++) {
      const wanted = makeSheet(KV_KNF, `d28-${k}`, 'any').parts[1].stations[0].check as Check<'expression'>;
      expect((await checkStation(wanted, tex(canonicalKnf(wanted.function)), NONE)).kind).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(KV_KNF);
