import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation, rightAnswer } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { BINARY_SUBTRACTION_LESSON } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D11 Binary subtraction', () => {
  it('goes below 0 for some seeds and not for others', () => {
    const wraps = Array.from({ length: 24 }, (_, k) => makeSheet(BINARY_SUBTRACTION_LESSON, `d11-${k}`, 'any').parts[1].stations[1].solution!.en!.startsWith('It wrapped'));
    expect(wraps).toContain(true);
    expect(wraps).toContain(false);
  });

  it('refuses the difference without its borrows', async () => {
    const wanted = makeSheet(BINARY_SUBTRACTION_LESSON, 'd11', 'any').parts[0].stations[0].check as Check<'bitRow'>;
    const right = (await rightAnswer(wanted, NONE, 'en')) as Record<string, string>;
    const carry = Object.keys(right).find((k) => k.startsWith('carry:') && right[k] === '1');
    if (carry) expect(await checkStation(wanted, { ...right, [carry]: '0' }, NONE)).toMatchObject({ kind: 'logic' });
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(BINARY_SUBTRACTION_LESSON);
