import { makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadEngineForTests } from '@app/test/engine';
import { layOut, slotsOf, viewOf } from '@app/worksheet/state';
import { drawnAndSolved, expectAllOnPhone } from '@app/test/family-tests';
import { MARKING } from './marking';

beforeAll(loadEngineForTests);

describe('T3 Marking the figure', () => {
  it('solves for every seed', async () => {
    for (const seed of Array.from({ length: 12 }, (_, k) => `t3-${k}`)) await drawnAndSolved(MARKING, seed, 'any');
  });

  it('asks every mark at its level 2, one tool at a time', () => {
    const worksheet = makeSheet(MARKING, 'x', 'any');
    const stations = slotsOf(layOut(worksheet, 'desktop', viewOf(worksheet.level!))).map((slot) => slot.station!);
    expect(stations.map((s) => s.id)).toEqual(['currents', 'voltages', 'junctions', 'loops', 'junction-signs', 'loop-signs']);
  });

  it('keeps every station on a phone, where the tools work by touch', () => expectAllOnPhone(makeSheet(MARKING, 'phone', 'any')));
});
