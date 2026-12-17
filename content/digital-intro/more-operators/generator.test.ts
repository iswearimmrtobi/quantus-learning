import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { MORE_OPERATORS_LESSON } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D3 XOR, XNOR, NAND, NOR and implication', () => {
  it('draws every operator among the scenarios', () => {
    expect(new Set(SCENARIOS.map((s) => s.operator)).size).toBe(5);
  });

  it('takes the operator’s symbol, and refuses it where AND, OR and NOT are asked', async () => {
    for (let k = 0; k < 8; k++) {
      const [symbol, basic] = makeSheet(MORE_OPERATORS_LESSON, `d3-${k}`, 'any').parts[1].stations;
      const example = (symbol.check as Check<'expression'>).example;
      expect(await checkStation(symbol.check, example, NONE), example).toEqual({ kind: 'right' });
      expect((await checkStation(basic.check, example, NONE)).kind, example).not.toBe('right');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(MORE_OPERATORS_LESSON);
