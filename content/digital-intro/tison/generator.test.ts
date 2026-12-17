import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { TISON_LESSON } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D33 Tison’s method', () => {
  it('refuses the products of the DNF given, which leave a prime out', async () => {
    for (const given of ['three', 'four']) {
      const sheet = makeSheet(TISON_LESSON, `d33-${given}`, given);
      const wanted = sheet.parts[1].stations[0].check as Check<'terms'>;
      const dnf = sheet.scenario.en!.match(/\$f = (.*?)\$/)![1];
      expect((await checkStation(wanted, dnf.split(' \\lor '), NONE)).kind, dnf).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(TISON_LESSON);
