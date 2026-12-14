import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation, rightAnswer } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { OPERATORS_LESSON } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D2 NOT, AND, OR', () => {
  it('gives every scenario a sentence for each operator', () => {
    for (const scenario of SCENARIOS) expect(scenario.sentences.map((s) => s.operator).sort(), scenario.id).toEqual(['and', 'not', 'or']);
  });

  it('rejects the table with the output turned round in one row', async () => {
    for (let k = 0; k < 8; k++) {
      const station = makeSheet(OPERATORS_LESSON, `d2-${k}`, 'any').parts[1].stations[0];
      const wanted = station.check as Check<'truthTable'>;
      const right = (await rightAnswer(wanted, NONE, 'en')) as Record<string, string>;
      const verdict = await checkStation(wanted, { ...right, 'out:3': right['out:3'] === '1' ? '0' : '1' }, NONE);
      expect(verdict).toMatchObject({ kind: 'logic', wrong: ['out:3'] });
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(OPERATORS_LESSON);
