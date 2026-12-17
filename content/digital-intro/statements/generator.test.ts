import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation, rightAnswer } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { STATEMENTS } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D1 Statements and truth tables', () => {
  it('rejects a table with one cell turned over', async () => {
    for (const given of ['two', 'three']) {
      const station = makeSheet(STATEMENTS, `d1-${given}`, given).parts[1].stations[0];
      const wanted = station.check as Check<'truthTable'>;
      const right = (await rightAnswer(wanted, NONE, 'en')) as Record<string, string>;
      expect(await checkStation(wanted, { ...right, 'out:0': right['out:0'] === '1' ? '0' : '1' }, NONE)).toMatchObject({ kind: 'logic', wrong: ['out:0'] });
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(STATEMENTS);
