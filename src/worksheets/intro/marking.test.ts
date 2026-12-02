import { beforeAll, describe, expect, it } from 'vitest';
import { Random } from '../../generate/random';
import { loadEngineForTests } from '../../test/engine';
import { layOut, slotsOf, viewOf } from '../../worksheet/state';
import { drawnAndSolved, expectAllOnPhone } from '../family-tests';
import { MARKING } from './marking';

beforeAll(loadEngineForTests);

describe('T3 Marking the figure', () => {
  it('solves for every seed', async () => {
    for (const seed of Array.from({ length: 12 }, (_, k) => `t3-${k}`)) await drawnAndSolved(MARKING, seed, 'any');
  });

  it('asks every mark at its level 2, one tool at a time', () => {
    const worksheet = MARKING.make(new Random('x'), 'any');
    const stations = slotsOf(layOut(worksheet, 'desktop', viewOf(worksheet.level!))).map((slot) => slot.station!);
    expect(stations.map((s) => s.id)).toEqual(['currents', 'voltages', 'junctions', 'loops', 'junction-signs', 'loop-signs']);
  });

  it('keeps every station on a phone, where the tools work by touch', () => expectAllOnPhone(MARKING.make(new Random('phone'), 'any')));
});
