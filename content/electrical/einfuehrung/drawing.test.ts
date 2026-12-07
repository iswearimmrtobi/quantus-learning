import { makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadEngineForTests } from '@app/test/engine';
import { layOut, slotsOf, viewOf } from '@app/worksheet/state';
import { drawnAndSolved, expectLevelsRight } from '@app/test/family-tests';
import { DRAWING } from './drawing';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `t5-${k}`);

describe('T5 Drawing a circuit', () => {
  it('solves for every seed, and its drawing checks as right with the lamp open', async () => {
    for (const seed of SEEDS) {
      const { worksheet } = await drawnAndSolved(DRAWING, seed, 'any');
      await expectLevelsRight(worksheet);
    }
  });

  it('starts with the drawing at its level 3 on a desktop, and gives the figure on a phone', () => {
    const worksheet = makeSheet(DRAWING, 'x', 'any');
    const view = viewOf(worksheet.level!);
    expect(slotsOf(layOut(worksheet, 'desktop', view))[0].station?.kind).toBe('A27');
    expect(slotsOf(layOut(worksheet, 'phone', view)).map((slot) => slot.station?.kind)).toEqual([undefined, 'A10', 'A10']);
  });
});
