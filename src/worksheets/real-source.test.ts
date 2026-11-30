import { beforeAll, describe, expect, it } from 'vitest';
import { api, type Kirchhoff } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { solveChanged, valueOf } from '../check';
import { Random } from '../generate/random';
import { loadEngineForTests } from '../test/engine';
import { withRightModels } from '../worksheet/answers';
import { layOut, slotsOf } from '../worksheet/state';
import { GIVEN, REAL_SOURCE } from './real-source';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b6-${k}`);

/** Every quantity a value of the text may stand for, as the engine has it. */
const quantityOf = (solution: Kirchhoff, shorted: Kirchhoff, symbol: string) =>
  ({
    Uq: valueOf(solution, 'Uq', 'voltage'),
    Ri: valueOf(solution, 'Ri', 'resistance'),
    RL: valueOf(solution, 'RL', 'resistance'),
    I: valueOf(solution, 'RL', 'current'),
    Ukl: valueOf(solution, 'RL', 'voltage'),
    Ik: valueOf(shorted, 'Ri', 'current'),
  })[symbol];

describe.each(GIVEN.map((v) => [v.id] as const))('B6 given %s', (given) => {
  it('gives in the text the values of the circuit it solves', async () => {
    for (const seed of SEEDS) {
      const worksheet = REAL_SOURCE.make(new Random(seed), given);
      const elements = withRightModels(worksheet);
      const solution = await api.solveKirchhoff(toKirchhoffRequest(elements));
      const shorted = (await solveChanged(elements, [{ part: 'RL', set: { r: '0\\Omega' } }]))!;
      const station = worksheet.parts[0].stations.find((s) => s.id === 'given')!;
      if (station.check.type !== 'assign') throw new Error('A5 expected');
      for (const item of station.check.items) {
        const value = quantityOf(solution, shorted, item.answers[0])!;
        const text = typeof item.value === 'string' ? item.value : item.value.en;
        const ratio = await api.evaluate(`\\frac{${text}}{${value.result}}`);
        expect(Number(ratio.value), `${seed}: ${text} as ${item.answers[0]}`).toBeCloseTo(1, 9);
      }
    }
  });

  it('keeps the values in the ranges of a real battery', async () => {
    for (const seed of SEEDS) {
      const worksheet = REAL_SOURCE.make(new Random(seed), given);
      const solution = await api.solveKirchhoff(toKirchhoffRequest(withRightModels(worksheet)));
      const number = (part: string, quantity: 'voltage' | 'current') => Math.abs(Number(valueOf(solution, part, quantity)!.value));
      // The battery keeps more than 60 % of its voltage under load, and loses some.
      const share = (await api.evaluate(`\\frac{${valueOf(solution, 'RL', 'voltage')!.result}}{${valueOf(solution, 'Uq', 'voltage')!.result}}`)).value;
      expect(Number(share), seed).toBeGreaterThan(0.6);
      expect(Number(share), seed).toBeLessThan(1);
      expect(number('Uq', 'voltage')).toBeGreaterThan(0);
    }
  });

  it('loses no station on a phone', () => {
    const worksheet = REAL_SOURCE.make(new Random('phone'), given);
    expect(slotsOf(layOut(worksheet, 'phone')).every((slot) => slot.station)).toBe(true);
  });

  it('draws different tasks from different seeds', () => {
    const tasks = new Set(SEEDS.map((seed) => JSON.stringify(REAL_SOURCE.make(new Random(seed), given).scenario)));
    expect(tasks.size).toBeGreaterThan(SEEDS.length / 2);
  });
});
