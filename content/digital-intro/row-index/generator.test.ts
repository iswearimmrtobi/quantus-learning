import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { ROW_INDEX_LESSON } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D16 Row index', () => {
  it('refuses the index read from the wrong end', async () => {
    for (const given of ['three', 'four']) {
      for (let k = 0; k < 6; k++) {
        const station = makeSheet(ROW_INDEX_LESSON, `d16-${k}`, given).parts[0].stations[0];
        const wanted = station.check as Check<'number'>;
        const n = given === 'four' ? 4 : 3;
        const reversed = parseInt(Number(wanted.value).toString(2).padStart(n, '0').split('').reverse().join(''), 2);
        if (String(reversed) !== wanted.value) expect((await checkStation(wanted, String(reversed), NONE)).kind).toBe('logic');
      }
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(ROW_INDEX_LESSON);
