import { beforeAll, describe, expect, it } from 'vitest';
import { checkStation, rightAnswer } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check } from '@sdk/model';
import { KV_MAP_LESSON } from './generator';

beforeAll(loadEngineForTests);

const NONE = { elements: [], solution: null };

describe('D26 The KV map', () => {
  it('names a cell entered wrong', async () => {
    for (const given of ['three', 'four']) {
      const wanted = makeSheet(KV_MAP_LESSON, `d26-${given}`, given).parts[1].stations[0].check as Check<'kvFill'>;
      const right = (await rightAnswer(wanted, NONE, 'en')) as Record<string, string>;
      const verdict = await checkStation(wanted, { ...right, '3': right['3'] === '1' ? '0' : '1' }, NONE);
      expect(verdict).toMatchObject({ kind: 'logic' });
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(KV_MAP_LESSON);
