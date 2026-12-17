import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { parse, tableOf } from '@sdk/logic';
import type { Check } from '@sdk/model';
import { LAWS_LESSON } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };
const XYZ = ['x', 'y', 'z'];

describe('D17 Laws of Boolean algebra', () => {
  it('states laws that hold, and applies them rightly', () => {
    for (const s of SCENARIOS) {
      const [left, right] = s.statement.split(' = ');
      expect(tableOf(parse(left), XYZ), s.id).toEqual(tableOf(parse(right), XYZ));
      expect(tableOf(parse(s.left), XYZ), s.id).toEqual(tableOf(parse(left), XYZ));
      expect(tableOf(parse(s.apply.example), XYZ), s.id).toEqual(tableOf(parse(s.apply.latex), XYZ));
    }
  });

  it('refuses the expression left as it was', async () => {
    for (let k = 0; k < 8; k++) {
      const station = makeSheet(LAWS_LESSON, `d17-${k}`, 'any').parts[2].stations[0];
      const wanted = station.check as Check<'expression'>;
      const given = station.question.en!.match(/\$g = (.*?)\$/)![1];
      expect((await checkStation(wanted, given, NONE)).kind, given).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(LAWS_LESSON);
