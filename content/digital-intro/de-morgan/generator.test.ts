import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { DE_MORGAN_LESSON } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D19 De Morgan and negation', () => {
  it('refuses the bar left over the whole expression', async () => {
    for (let k = 0; k < 8; k++) {
      const sheet = makeSheet(DE_MORGAN_LESSON, `d19-${k}`, 'any');
      const wanted = sheet.parts[1].stations[0].check as Check<'expression'>;
      const f = sheet.scenario.en!.match(/\$f = (.*?)\$/)![1];
      expect((await checkStation(wanted, `\\overline{${f}}`, NONE)).kind).toBe('logic');
      expect((await checkStation(wanted, f, NONE)).kind).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(DE_MORGAN_LESSON);
