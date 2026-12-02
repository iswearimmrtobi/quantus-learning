import { beforeAll, describe, expect, it } from 'vitest';
import { faultFits } from '../../check';
import { Random } from '../../generate/random';
import { loadEngineForTests } from '../../test/engine';
import { withRightModels } from '../../worksheet/answers';
import { drawnAndSolved, expectAllOnPhone } from '../family-tests';
import { SOURCE, WORKING } from './working';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `t4-${k}`);

describe('T4 Working with the circuit', () => {
  it('solves for every seed', async () => {
    for (const seed of SEEDS) await drawnAndSolved(WORKING, seed, 'any');
  });

  it('has one lamp only whose failure gives the reading', async () => {
    for (const seed of SEEDS) {
      const worksheet = WORKING.make(new Random(seed), 'any');
      const station = worksheet.parts[1].stations[0];
      if (station.check.type !== 'fault') throw new Error('No A17 station.');
      const elements = withRightModels(worksheet);
      for (const id of [SOURCE, 'R1', 'R2', 'R3']) expect(await faultFits(id, station.check.readings, elements), `${seed} ${id}`).toBe(id === station.check.part);
    }
  });

  it('keeps every station on a phone', () => expectAllOnPhone(WORKING.make(new Random('phone'), 'any')));
});
