import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { functionOf, minimalCover, parse } from '@sdk/logic';
import type { Check } from '@sdk/model';
import { VARS3 } from '../common';
import { NAND_NOR_LESSON } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D20 NAND only, NOR only', () => {
  it('has two terms or more in both minimal forms', () => {
    for (const s of SCENARIOS) {
      const f = functionOf(parse(s.expression), VARS3);
      for (const form of ['dnf', 'knf'] as const) expect(minimalCover(f, form).length, `${s.id} ${form}`).toBeGreaterThan(1);
    }
  });

  it('refuses the minimal form itself where only NANDs or NORs are asked', async () => {
    for (const given of ['nand', 'nor']) {
      const sheet = makeSheet(NAND_NOR_LESSON, `d20-${given}`, given);
      const wanted = sheet.parts[0].stations[0].check as Check<'expression'>;
      const minimal = sheet.parts[0].stations[0].hints[2].text.en!.match(/\$\w = (.*)\$/)![1];
      expect((await checkStation(wanted, minimal, NONE)).kind, minimal).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(NAND_NOR_LESSON);
