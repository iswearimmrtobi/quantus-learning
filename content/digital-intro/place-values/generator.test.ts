import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { fromBase } from '@sdk/bits';
import type { Check } from '@sdk/model';
import { PLACE_VALUES_LESSON } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D7 Positional number systems', () => {
  it('draws values that fit the digits shown, one more too', () => {
    for (const s of SCENARIOS) expect(s.values.to + 1, s.id).toBeLessThan(s.base ** s.places);
  });

  it('reads the digits, and refuses them read in decimal', async () => {
    for (let k = 0; k < 8; k++) {
      const station = makeSheet(PLACE_VALUES_LESSON, `d7-${k}`, 'any').parts[1].stations[0];
      const wanted = station.check as Check<'number'>;
      expect(String(fromBase(wanted.from!.digits, wanted.from!.format.base))).toBe(wanted.value);
      if (/^\d+$/.test(wanted.from!.digits)) expect((await checkStation(wanted, String(Number(wanted.from!.digits)), NONE)).kind).toBe('logic');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(PLACE_VALUES_LESSON);
