import { beforeAll, describe, expect, it } from 'vitest';
import { check, equivalentOf, solveChanged, valueOf } from '@app/check';
import { Random } from '@sdk/random';
import { loadEngineForTests } from '@app/test/engine';
import { isReduced, networkOf, take, type Network, type Step, type StepKind } from '@app/worksheet/reduce';
import { drawnAndSolved, familyTests, magnitude } from '@app/test/family-tests';
import { drawBridge, GIVEN, SOURCE, STAR_DELTA, starOf } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b23-${k}`);

/** Steps of the kinds allowed that reduce `network` to one resistance, found by trying every step; null if none do. */
function reduction(network: Network, kinds: StepKind[], depth = 0): Step[] | null {
  if (isReduced(network)) return [];
  if (depth > 8) return null;
  const ids = network.resistances.map((r) => r.id);
  const tries: Step[] = [];
  for (let a = 0; a < ids.length; a++)
    for (let b = a + 1; b < ids.length; b++) {
      tries.push({ kind: 'series', members: [ids[a], ids[b]] }, { kind: 'parallel', members: [ids[a], ids[b]] });
      for (let c = b + 1; c < ids.length; c++) tries.push({ kind: 'deltaToStar', members: [ids[a], ids[b], ids[c]] }, { kind: 'starToDelta', members: [ids[a], ids[b], ids[c]] });
    }
  for (const step of tries.filter((s) => kinds.includes(s.kind))) {
    const next = take(network, step, depth + 1);
    if (typeof next === 'string') continue;
    const rest = reduction(next, kinds, depth + 1);
    if (rest) return [step, ...rest];
  }
  return null;
}

/** A sheet's station by id, from its parts or Weiterdenken. */
const stationOf = (worksheet: Awaited<ReturnType<typeof drawnAndSolved>>['worksheet'], id: string) =>
  [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further].find((s) => s.id === id)!;

describe.each(GIVEN.map((v) => [v.id] as const))('B23 given %s', (given) => {
  it('draws a bridge that series and parallel cannot reduce, but the delta asked for opens up', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const drawn = drawBridge(random, scenario, given);
      const { elements } = await drawnAndSolved(STAR_DELTA, seed, given);
      const network = networkOf(elements, SOURCE);
      expect(reduction(network, ['series', 'parallel']), seed).toBeNull();
      // The delta the sheet names, turned first, and then series and parallel are enough.
      const turned = take(network, { kind: 'deltaToStar', members: starOf(drawn.delta).members }, 1);
      expect(typeof turned, seed).not.toBe('string');
      expect(reduction(turned as Network, ['series', 'parallel'], 1), seed).not.toBeNull();
      const equivalent = await equivalentOf(elements, SOURCE);
      expect(await magnitude(equivalent!.resistance, 'Ω'), seed).toBeCloseTo(drawn.total, 6);
    }
  });

  it('takes each star resistor only at its own corner', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const drawn = drawBridge(random, scenario, given);
      const { worksheet, elements, solution } = await drawnAndSolved(STAR_DELTA, seed, given);
      const { members, corners } = starOf(drawn.delta);
      const sum = members.reduce((s, id) => s + drawn.r[id], 0);
      const at = corners.map((c) => (drawn.r[c.meet[0]] * drawn.r[c.meet[1]]) / sum);
      for (const [k, value] of at.entries()) {
        const station = stationOf(worksheet, `star-${k + 1}`);
        if (station.check.type !== 'value') throw new Error('No value');
        const context = { elements, solution };
        expect(await check(`${value}Ohm`, station.check, context), seed).toEqual({ kind: 'right' });
        // Another corner's value, unless the two happen to be equal.
        const other = at[(k + 1) % 3];
        if (Math.abs(other / value - 1) > 0.02) expect((await check(`${other}Ohm`, station.check, context)).kind, seed).not.toBe('right');
      }
    }
  });

  it('asks for a current through R5 that flows, and that the balancing R4 stops', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const scenario = random.pick(SCENARIOS);
      const drawn = drawBridge(random, scenario, given);
      const { elements, solution } = await drawnAndSolved(STAR_DELTA, seed, given);
      const i5 = await magnitude(valueOf(solution, 'R5', 'current'), 'A');
      const total = await magnitude(valueOf(solution, SOURCE, 'current'), 'A');
      expect(i5 / total, seed).toBeGreaterThan(0.005);
      const balanced = await solveChanged(elements, [{ part: 'R4', set: { r: `${(drawn.r.R2 * drawn.r.R3) / drawn.r.R1}\\Omega` } }]);
      expect(await magnitude(valueOf(balanced, 'R5', 'current'), 'A'), seed).toBeLessThan(1e-9 + total * 1e-9);
    }
  });

  it('explains that leaving R5 out is wrong here', async () => {
    for (const seed of SEEDS) {
      const { worksheet } = await drawnAndSolved(STAR_DELTA, seed, given);
      const why = stationOf(worksheet, 'why');
      if (why.check.type !== 'choice') throw new Error('No choice');
      const leaveOut = why.check.options.find((o) => o.id === 'leave-out')!;
      expect(leaveOut.right, seed).toBeFalsy();
      expect(leaveOut.why?.en, seed).toMatch(/approx/);
    }
  });
});

familyTests(STAR_DELTA, {
  givenValue: (key, solution) =>
    key === 'U' ? valueOf(solution, SOURCE, 'voltage') : key === 'I' ? valueOf(solution, SOURCE, 'current') : valueOf(solution, key, 'resistance'),
});
