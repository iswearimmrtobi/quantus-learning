import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { KNF } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D23 Conjunctive normal form', () => {
  it('refuses the expression as given, which is no KNF', async () => {
    for (let k = 0; k < 8; k++) {
      const sheet = makeSheet(KNF, `d23-${k}`, 'any');
      const wanted = sheet.parts[1].stations[0].check as Check<'expression'>;
      const given = sheet.scenario.en!.match(/\$f = (.*?)\$/)![1];
      expect((await checkStation(wanted, given, NONE)).kind, given).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(KNF);
