import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { inBase } from '@sdk/bits';
import type { Check } from '@sdk/model';
import { BIN_OCT_HEX } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D9 Binary, octal, hexadecimal', () => {
  it('refuses the bits grouped from the left', async () => {
    for (let k = 0; k < 12; k++) {
      const sheet = makeSheet(BIN_OCT_HEX, `d9-${k}`, 'any');
      for (const station of sheet.parts[0].stations) {
        const wanted = station.check as Check<'number'>;
        if (wanted.format.base !== 8 || Number(wanted.value) > 255) continue;
        const bits = inBase(Number(wanted.value), 2, 8);
        // Grouped from the left: the last group short, read as if it were whole.
        const left = bits.match(/.{1,3}/g)!.map((g) => parseInt(g, 2).toString(8)).join('');
        if (left === inBase(Number(wanted.value), 8, 3)) continue;
        expect((await checkStation(wanted, left, NONE)).kind).not.toBe('right');
      }
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(BIN_OCT_HEX);
