import { beforeAll, describe, expect, it } from 'vitest';
import { changed, check, equivalentOf, valueOf } from '../check';
import { Random } from '../generate/random';
import { loadEngineForTests } from '../test/engine';
import { isReduced, networkOf, take, type Network, type Step, type StepKind } from '../worksheet/reduce';
import { drawnAndSolved, expectAllOnPhone, magnitude } from './family-tests';
import { drawNetwork, GIVEN, MIXED, SCENARIOS, SOURCE } from './mixed';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b7-${k}`);

/** Steps that reduce `network` to one resistance, found by trying every step; null if none do. */
function reduction(network: Network, depth = 0): Step[] | null {
  if (isReduced(network)) return [];
  if (depth > 8) return null;
  const ids = network.resistances.map((r) => r.id);
  const tries: { kind: StepKind; members: string[] }[] = [];
  for (let a = 0; a < ids.length; a++)
    for (let b = a + 1; b < ids.length; b++) {
      tries.push({ kind: 'series', members: [ids[a], ids[b]] }, { kind: 'parallel', members: [ids[a], ids[b]] });
      for (let c = b + 1; c < ids.length; c++) tries.push({ kind: 'starToDelta', members: [ids[a], ids[b], ids[c]] });
    }
  for (const step of tries) {
    const next = take(network, step, depth + 1);
    if (typeof next === 'string') continue;
    const rest = reduction(next, depth + 1);
    if (rest) return [step, ...rest];
  }
  return null;
}

describe.each(GIVEN.map((v) => [v.id] as const))('B7 given %s', (given) => {
  it('draws a network the steps reduce, and the engine sees the resistance drawn', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const drawn = drawNetwork(random, scenario, given);
      const { elements } = await drawnAndSolved(MIXED, seed, given);
      expect(reduction(networkOf(elements, SOURCE)), `${seed} ${scenario.id}`).not.toBeNull();
      const equivalent = await equivalentOf(elements, SOURCE);
      expect(await magnitude(equivalent!.resistance, 'Ω'), seed).toBeCloseTo(drawn.total, 6);
      expect(await check(`${drawn.total}Ohm`, { between: SOURCE }, { elements, solution: null })).toEqual({ kind: 'right' });
    }
  });

  it('asks for a supply of the scenario’s size, and a break that leaves the network joined', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const drawn = drawNetwork(random, scenario, given);
      const { worksheet, elements, solution } = await drawnAndSolved(MIXED, seed, given);
      const u = await magnitude(valueOf(solution, SOURCE, 'voltage'), 'V');
      expect(u, seed).toBeGreaterThanOrEqual(scenario.u[0] / 2 - 1e-9);
      expect(u, seed).toBeLessThanOrEqual(scenario.u[1] * 1.5 + 1e-9);
      const broken = worksheet.further.find((s) => s.id === 'broken')!.check;
      if (broken.type !== 'value' || !broken.changes) throw new Error('No break');
      const after = await equivalentOf(changed(elements, broken.changes), SOURCE);
      expect(await magnitude(after!.resistance, 'Ω'), seed).toBeGreaterThan(drawn.total);
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(MIXED.make(new Random('phone'), given)));
});

it('draws every scenario from some seed', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => new Random(`s${k}`).pick(SCENARIOS).id));
  expect(seen.size).toBe(SCENARIOS.length);
});

it('makes a bridge out of balance, so its middle carries current', () => {
  const scenario = SCENARIOS.find((s) => s.id === 'bridge')!;
  for (let k = 0; k < 40; k++) {
    const { values } = drawNetwork(new Random(`bridge-${k}`), scenario, 'voltage');
    expect(Math.abs(values.R1 * values.R4 - values.R2 * values.R3)).toBeGreaterThan(0.05 * values.R1 * values.R4);
  }
});
