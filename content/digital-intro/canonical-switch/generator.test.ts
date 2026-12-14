import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { CANONICAL_SWITCH } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D25 Canonical DNF ↔ KNF', () => {
  it('refuses the form given where the other is asked', async () => {
    for (const given of ['dnf-to-knf', 'knf-to-dnf']) {
      const sheet = makeSheet(CANONICAL_SWITCH, `d25-${given}`, given);
      const wanted = sheet.parts[0].stations[1].check as Check<'expression'>;
      const shown = sheet.scenario.en!.match(/\$f = (.*?)\$/)![1];
      expect((await checkStation(wanted, shown, NONE)).kind, shown).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(CANONICAL_SWITCH);
