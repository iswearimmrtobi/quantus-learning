import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { minimalForm } from '@sdk/logic';
import type { Check } from '@sdk/model';
import { tex } from '../common';
import { CANONICAL_KNF } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D24 Canonical KNF and maxterms', () => {
  it('refuses the minimal KNF where the canonical one is asked', async () => {
    for (let k = 0; k < 6; k++) {
      const wanted = makeSheet(CANONICAL_KNF, `d24-${k}`, 'any').parts[1].stations[1].check as Check<'expression'>;
      const minimal = tex(minimalForm(wanted.function, 'knf'));
      if (minimal !== wanted.example) expect((await checkStation(wanted, minimal, NONE)).kind, minimal).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(CANONICAL_KNF);
