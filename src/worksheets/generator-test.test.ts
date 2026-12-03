import { beforeAll, describe, expect, it } from 'vitest';
import { equivalentOf } from '../check';
import { resistance } from '../generate/circuit';
import { Random } from '../generate/random';
import { loadEngineForTests } from '../test/engine';
import { drawnAndSolved, magnitude } from './family-tests';
import { drawGenerated, GENERATOR_TEST, SHAPES } from './generator-test';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `gen-${k}`);

describe.each(SHAPES.map((v) => [v.id] as const))('generator test, %s', (shape) => {
  it('draws a network the engine solves, seeing the resistance drawn', async () => {
    for (const seed of SEEDS) {
      const { net, values } = drawGenerated(new Random(seed), shape);
      const { elements } = await drawnAndSolved(GENERATOR_TEST, seed, shape);
      const equivalent = await equivalentOf(elements, 'U');
      expect(await magnitude(equivalent!.resistance, 'Ω'), seed).toBeCloseTo(resistance(net, (p) => values[p.id]), 6);
    }
  });
});
