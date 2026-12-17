import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { parse, tableOf } from '@sdk/logic';
import type { Check } from '@sdk/model';
import { SIMPLIFYING } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D18 Simplifying with the laws', () => {
  it('keeps the function through every step', () => {
    for (const s of SCENARIOS) {
      const inputs = s.text ? ['c', 'b', 'a'] : ['x', 'y', 'z'];
      const table = tableOf(parse(s.expression), inputs);
      for (const step of s.steps) expect(tableOf(parse(step.latex), inputs), `${s.id} ${step.latex}`).toEqual(table);
      expect(tableOf(parse(s.minimal), inputs), s.id).toEqual(table);
    }
  });

  it('refuses the long expression as the result', async () => {
    for (let k = 0; k < 8; k++) {
      const sheet = makeSheet(SIMPLIFYING, `d18-${k}`, 'any');
      const wanted = sheet.parts[1].stations[0].check as Check<'expression'>;
      // The expression as given: the longest `$f = …$` of the text.
      const long = [...sheet.scenario.en!.matchAll(/\$\w = ([^$]*)\$/g)].map((m) => m[1]).sort((p, q) => q.length - p.length)[0];
      expect((await checkStation(wanted, long, NONE)).kind, long).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(SIMPLIFYING);
