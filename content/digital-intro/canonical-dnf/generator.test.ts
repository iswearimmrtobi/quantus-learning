import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { minimalForm } from '@sdk/logic';
import type { Check } from '@sdk/model';
import { tex } from '../common';
import { CANONICAL_DNF } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D22 Canonical DNF and minterms', () => {
  it('refuses the minimal DNF where the canonical one is asked', async () => {
    for (let k = 0; k < 6; k++) {
      const wanted = makeSheet(CANONICAL_DNF, `d22-${k}`, 'any').parts[1].stations[1].check as Check<'expression'>;
      const minimal = tex(minimalForm(wanted.function));
      if (minimal !== wanted.example) expect((await checkStation(wanted, minimal, NONE)).kind, minimal).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(CANONICAL_DNF);
