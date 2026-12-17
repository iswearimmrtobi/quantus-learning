import { beforeAll, describe, expect, it } from 'vitest';
import { Random } from '@sdk/random';
import { isNice } from '@sdk/values';
import { buildPack } from '../format/build';
import { examplePack } from '../format/example-pack';
import { loadEngineForTests } from '../test/engine';
import { DrawError, drawValues, MAX_TRIES } from './draw-values';
import type { NumberValue } from './values';

beforeAll(loadEngineForTests);

const OHM = buildPack(examplePack()).pack!.lessons.ohm;
const SEEDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const num = (v: unknown) => v as NumberValue;

describe('drawing the values of a sheet', () => {
  it('draws the scenario, then each value in order, the same for the same seed', () => {
    const one = drawValues(OHM, 'ohm', 'lessons/ohm.yaml', 'ui', new Random('x'));
    const two = drawValues(OHM, 'ohm', 'lessons/ohm.yaml', 'ui', new Random('x'));
    expect(two.values).toEqual(one.values);
    const voltages = (OHM.scenarios as Record<string, { voltages: number[] }>)[one.scenario!.id].voltages;
    expect(voltages).toContain(num(one.values.u).value);
    expect(one.values.asks).toEqual({ kind: 'word', word: 'r' });
    expect(num(one.values.u)).toMatchObject({ unit: 'V', symbol: 'U' });
  });

  it('works out is: exactly, rounds digits on purpose, and redraws until nice holds', () => {
    for (const seed of SEEDS)
      for (const variant of ['ui', 'ur', 'ir']) {
        const { values } = drawValues(OHM, 'ohm', 'lessons/ohm.yaml', variant, new Random(seed));
        const [u, i, r, lower] = ['u', 'i', 'r', 'lower'].map((name) => num(values[name]));
        expect(r.value).toBeCloseTo(u.value / i.value, 9);
        expect(r.exact).toMatch(/^\d+(\/\d+)?$/);
        expect(lower).toMatchObject({ digits: 3, value: Number((u.value * 0.8).toPrecision(3)) });
        if (variant !== 'ur') expect(isNice(i.value, 3)).toBe(true);
        if (variant !== 'ui') expect(isNice(r.value, 3)).toBe(true);
      }
  });

  it('gives up after so many draws, naming the lesson, variant and scenario', () => {
    const never = { ...OHM, require: ['u < 0'] };
    let error: unknown;
    try {
      drawValues(never, 'ohm', 'lessons/ohm.yaml', 'ui', new Random('x'));
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(DrawError);
    expect((error as Error).message).toMatch(new RegExp(`^lessons/ohm\\.yaml, variant ui, scenario [a-z-]+: no draw of ${MAX_TRIES} met what it must \\(require u < 0 not met\\)$`));
  });

  it('chooses switches by variant or by a word value', () => {
    const lesson = { ...OHM, values: { ...(OHM.values as object), k: { is: { by: 'asks', r: 1, i: 2, u: 3 } }, m: { by: 'variant', ui: { is: 10 }, else: { is: 20 } } } };
    const drawn = drawValues(lesson, 'ohm', 'lessons/ohm.yaml', 'ur', new Random('x'));
    expect(num(drawn.values.k).value).toBe(2);
    expect(num(drawn.values.m).value).toBe(20);
  });
});
