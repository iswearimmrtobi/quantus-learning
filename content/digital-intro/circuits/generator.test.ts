import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { functionOf, latex, tableOf } from '@sdk/logic';
import { VARS3 } from '../common';
import { CIRCUITS } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D4 Reading and drawing gate circuits', () => {
  it('draws two outputs that are different functions', () => {
    for (const s of SCENARIOS) expect(tableOf(s.read.expr, VARS3), s.id).not.toEqual(tableOf(s.draw.expr, VARS3));
  });

  it('refuses the drawn output’s expression for the circuit shown', async () => {
    for (const s of SCENARIOS) {
      const read = { type: 'expression' as const, function: functionOf(s.read.expr, VARS3, s.read.name), form: 'any' as const, example: '' };
      expect((await checkStation(read, latex(s.draw.expr), NONE)).kind, s.id).toBe('logic');
    }
  });

  it('shows the circuit it asks to read', () => {
    const sheet = makeSheet(CIRCUITS, 'd4', 'any');
    expect(sheet.logic?.show).toBe('circuit');
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(CIRCUITS);
