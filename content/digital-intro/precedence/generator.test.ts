import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { parse, tableOf } from '@sdk/logic';
import type { Check } from '@sdk/model';
import { PRECEDENCE_LESSON } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };
const VARS = ['x', 'y', 'z'];

describe('D5 Evaluating expressions, precedence', () => {
  it('brackets each shape as written, and reads it wrongly otherwise', () => {
    for (const s of SCENARIOS) {
      expect(tableOf(parse(s.bracketed), VARS), s.id).toEqual(tableOf(parse(s.written), VARS));
      for (const w of s.wrong) expect(tableOf(parse(w.latex), VARS), `${s.id} ${w.latex}`).not.toEqual(tableOf(parse(s.written), VARS));
    }
  });

  it('refuses the words written without their brackets', async () => {
    for (let k = 0; k < 8; k++) {
      const station = makeSheet(PRECEDENCE_LESSON, `d5-${k}`, 'any').parts[2].stations[0];
      const wanted = station.check as Check<'expression'>;
      const bare = wanted.example.replace(/[()]/g, '');
      if (bare === wanted.example) continue;
      expect((await checkStation(wanted, bare, NONE)).kind, bare).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(PRECEDENCE_LESSON);
