import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { bridge, loop, parallel, part, series } from '../generate/circuit';
import { check, checkStation, equivalentOf } from '../check';
import { loadEngineForTests } from '../test/engine';
import { isReduced, networkOf, replay, stepLatex, take, type Step } from './reduce';

beforeAll(loadEngineForTests);

const r = (id: string, ohms: number) => part({ id, kind: 'resistor', r: `${ohms}\\Omega` });
const source = part({ id: 'V1', kind: 'voltageSource', u: '10V' });

/** V1 feeding R1 in series with R2 ∥ R3. */
const mixed = loop(source, series([r('R1', 10), parallel([r('R2', 20), r('R3', 20)])]));

/** V1 feeding a bridge: R1, R3 on the left, R2, R4 on the right, R5 across. */
const bridged = bridge(source, { topLeft: r('R1', 10), bottomLeft: r('R3', 20), topRight: r('R2', 30), bottomRight: r('R4', 40) }, r('R5', 50));

describe('A16 reducing step by step', () => {
  it('merges in parallel, then in series, until one is left', () => {
    const start = networkOf(mixed.elements, 'V1');
    expect(start.resistances.map((x) => x.id)).toEqual(['R1', 'R2', 'R3']);
    // R1 and R2 do not share a node of their own: R3 hangs there too.
    expect(take(start, { kind: 'series', members: ['R1', 'R2'] }, 1)).toBe('notSeries');
    expect(take(start, { kind: 'parallel', members: ['R1', 'R2'] }, 1)).toBe('notParallel');
    const steps: Step[] = [
      { kind: 'parallel', members: ['R2', 'R3'] },
      { kind: 'series', members: ['R1', 'P1'] },
    ];
    const { network, error } = replay(start, steps);
    expect(error).toBeNull();
    expect(isReduced(network)).toBe(true);
    expect(network.resistances[0].symbol).toBe('R_{123}');
    const after = replay(start, steps.slice(0, 1)).network;
    expect(stepLatex(start, after, steps[0])).toBe('R_{23} = R_{2} \\parallel R_{3}');
  });

  it('needs a star–delta conversion for a bridge', () => {
    const start = networkOf(bridged.elements, 'V1');
    expect(start.resistances).toHaveLength(5);
    for (const [a, b] of [['R1', 'R2'], ['R1', 'R3'], ['R1', 'R5'], ['R3', 'R4']])
      for (const kind of ['series', 'parallel'] as const) expect(typeof take(start, { kind, members: [a, b] }, 1), `${kind} ${a} ${b}`).toBe('string');
    expect(take(start, { kind: 'deltaToStar', members: ['R1', 'R3', 'R5'] }, 1)).toBe('notDelta');
    // The star at the left middle node: R1, R3 and R5.
    const steps: Step[] = [
      { kind: 'starToDelta', members: ['R1', 'R3', 'R5'] },
    ];
    const once = replay(start, steps);
    expect(once.error).toBeNull();
    expect(once.network.resistances).toHaveLength(5);
    // The delta's sides: one between the rails (parallel to the source), one each in parallel with R2 and R4.
    const sides = once.network.resistances.filter((x) => x.id.startsWith('D'));
    const withR2 = sides.find((d) => take(once.network, { kind: 'parallel', members: ['R2', d.id] }, 2) !== 'notParallel')!;
    const withR4 = sides.find((d) => take(once.network, { kind: 'parallel', members: ['R4', d.id] }, 2) !== 'notParallel')!;
    const rails = sides.find((d) => d !== withR2 && d !== withR4)!;
    const all: Step[] = [
      ...steps,
      { kind: 'parallel', members: ['R2', withR2.id] },
      { kind: 'parallel', members: ['R4', withR4.id] },
      { kind: 'series', members: ['P2', 'P3'] },
      { kind: 'parallel', members: ['S4', rails.id] },
    ];
    const done = replay(start, all);
    expect(done.error).toBeNull();
    expect(isReduced(done.network)).toBe(true);
  });

  it('lays a bridge out that the engine solves', async () => {
    const solved = await api.solveKirchhoff(toKirchhoffRequest(bridged.elements));
    expect(solved.error).toBeFalsy();
    expect(solved.elements.find((e) => e.id === 'R5')?.current?.result).toBeTruthy();
  });

  it('is right once one resistance is left, and the engine knows its value', async () => {
    const context = { elements: mixed.elements, solution: null };
    const wanted = { type: 'reduce' as const, source: 'V1' };
    expect(await checkStation(wanted, { steps: [{ kind: 'parallel', members: ['R2', 'R3'] }] }, context)).toEqual({ kind: 'notReduced' });
    expect(await checkStation(wanted, { steps: [{ kind: 'series', members: ['R1', 'R2'] }] }, context)).toEqual({ kind: 'step', step: 0, error: 'notSeries' });
    const steps: Step[] = [
      { kind: 'parallel', members: ['R2', 'R3'] },
      { kind: 'series', members: ['R1', 'P1'] },
    ];
    expect(await checkStation(wanted, { steps }, context)).toEqual({ kind: 'right' });
    // 10 Ω + 20 Ω ∥ 20 Ω = 20 Ω.
    expect((await equivalentOf(mixed.elements, 'V1'))?.resistance.value).toBe('20');
    expect(await check('20Ohm', { between: 'V1' }, context)).toEqual({ kind: 'right' });
    expect(await check('20kOhm', { between: 'V1' }, context)).toEqual({ kind: 'prefix' });
  });
});
