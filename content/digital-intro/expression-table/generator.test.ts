import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation, rightAnswer } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { parse, variables } from '@sdk/logic';
import type { Check } from '@sdk/model';
import { EXPRESSION_TABLE } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D6 The truth table of an expression', () => {
  it('reads every expression and column over c, b, a', () => {
    for (const s of SCENARIOS) for (const latex of [s.expression, ...s.columns]) for (const x of variables(parse(latex))) expect(['c', 'b', 'a'], `${s.id} ${latex}`).toContain(x);
  });

  it('names a wrong cell in between', async () => {
    const station = makeSheet(EXPRESSION_TABLE, 'd6', 'any').parts[0].stations[0];
    const wanted = station.check as Check<'truthTable'>;
    const right = (await rightAnswer(wanted, NONE, 'en')) as Record<string, string>;
    expect(await checkStation(wanted, { ...right, '0:5': right['0:5'] === '1' ? '0' : '1' }, NONE)).toMatchObject({ kind: 'logic', wrong: ['0:5'] });
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(EXPRESSION_TABLE);
