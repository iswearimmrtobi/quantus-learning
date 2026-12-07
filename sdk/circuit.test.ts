import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { circuitKit } from '@quantus/circuit/kit';
import { toKirchhoffRequest, type EditorElement } from '@quantus/circuit/model';
import { crossingFrames, frameLayouts } from '@quantus/schematic/frames';
import { loadEngineForTests } from '../src/test/engine';
import { loop, network, parallel, part, partsOf, resistance, resistors, series, type Circuit, type Net, type Part } from '@sdk/circuit';
import { Random } from '@sdk/random';
import { resistor } from '@sdk/values';

beforeAll(loadEngineForTests);

const SOURCE: Part = { id: 'V1', kind: 'voltageSource', u: '12V' };
/** A resistor's value in ohms, from its field as the layout writes it. */
const ohms = (p: Part) => Number(p.r!.replace('\\Omega', '').replace('k', 'e3').replace('M', 'e6'));

async function solved(elements: EditorElement[]) {
  const solution = await api.solveKirchhoff(toKirchhoffRequest(elements));
  expect(solution.error).toBeFalsy();
  return solution;
}

/** The current through a part, in amperes. */
const currentOf = (solution: Awaited<ReturnType<typeof solved>>, id: string) => {
  const value = solution.elements.find((e) => e.id === id)!.current!;
  // Quantus writes micro as the Greek letter.
  const factor = ({ A: 1, mA: 1e-3, μA: 1e-6 } as Record<string, number>)[value.unit!];
  expect(factor, value.unit!).toBeDefined();
  return Math.abs(Number(value.value)) * factor;
};

describe('loop', () => {
  it('puts every part and wire end on the grid, no two parts in one place', () => {
    const random = new Random('grid');
    for (const shape of ['series', 'parallel', 'mixed'] as const) {
      const { elements } = loop(part(SOURCE), network(random, resistors(random, 5, (r) => resistor(r, 100, 1000)), shape));
      for (const e of elements) for (const c of [e.x, e.y, e.x2 ?? 0, e.y2 ?? 0]) expect(c % 20, `${shape} ${e.id}`).toBe(0);
      const places = elements.filter((e) => e.kind !== 'wire').map((e) => `${e.x},${e.y}`);
      expect(new Set(places).size).toBe(places.length);
    }
  });

  it('draws circuits the engine solves, with the current the network takes', async () => {
    const random = new Random('solve');
    for (const shape of ['series', 'parallel', 'mixed'] as const)
      for (const n of [1, 2, 3, 5, 7]) {
        const parts = resistors(random, n, (r) => resistor(r, 100, 10000));
        const net = network(random, parts, shape);
        expect(partsOf(net)).toHaveLength(n);
        const solution = await solved(loop(part(SOURCE), net).elements);
        const expected = 12 / resistance(net, ohms);
        expect(currentOf(solution, 'V1') / expected, `${shape} ${n}`).toBeCloseTo(1, 9);
      }
  });

  it('mixes series and parallel in a mixed network of three or more', () => {
    const random = new Random('mixed');
    const kinds = (net: Net): string[] => ('part' in net ? [] : 'series' in net ? ['series', ...net.series.flatMap(kinds)] : ['parallel', ...net.parallel.flatMap(kinds)]);
    for (let k = 0; k < 50; k++) {
      const found = new Set(kinds(network(random, resistors(random, random.int(3, 7), () => 100), 'mixed')));
      expect([...found].sort()).toEqual(['parallel', 'series']);
    }
  });

  it('frames a piece of the circuit with its terminals where the wires leave it', async () => {
    const battery = series([part(SOURCE), part({ id: 'Ri', kind: 'resistor', r: '1\\Omega' })], { id: 'battery', terminals: ['A', 'B'] });
    const load = part({ id: 'RL', kind: 'resistor', r: '5\\Omega' }, { id: 'load' });
    const { elements, frames } = loop(battery, load);
    const frame = frames.find((f) => f.id === 'battery')!;
    expect(frame.members).toEqual(expect.arrayContaining(['V1', 'Ri']));
    expect(frame.members).not.toContain('RL');
    expect(frame.terminals).toEqual([
      { part: 'V1', pin: 0, name: 'A' },
      { part: 'Ri', pin: 1, name: 'B' },
    ]);
    expect(frames.find((f) => f.id === 'load')).toEqual({ id: 'load', members: ['RL'], terminals: [{ part: 'RL', pin: 0 }, { part: 'RL', pin: 1 }] });
    const solution = await solved(elements);
    expect(currentOf(solution, 'RL')).toBeCloseTo(2, 9);
  });
});

describe('a flipped part', () => {
  it('pushes against the current: a source flipped on the load side is a fixed drop', async () => {
    const drop = { id: 'D', kind: 'voltageSource' as const, u: '2V', flipped: true };
    const { elements } = loop(part(SOURCE), series([part({ id: 'R1', kind: 'resistor', r: '100\\Omega' }), part(drop)]));
    const solution = await solved(elements);
    // (12 V − 2 V) / 100 Ω
    expect(currentOf(solution, 'R1')).toBeCloseTo(0.1, 12);
    expect(elements.find((e) => e.id === 'D')).not.toHaveProperty('flipped');
  });
});

describe('room for frames', () => {
  const kit = circuitKit(['resistor', 'voltageSource', 'wire']);
  /** The frames as drawn: none crosses another, none covers a part it does not hold. */
  const roomy = ({ elements, frames }: Circuit) => {
    const layouts = frameLayouts(
      frames.map((f) => ({ ...f, label: 'Label' })),
      elements,
      kit,
    );
    expect(crossingFrames(layouts)).toEqual([]);
    for (const { frame, rect } of layouts)
      for (const other of elements)
        if (other.kind !== 'wire' && !frame.members.includes(other.id))
          for (const box of kit.obstacles(other)) {
            const overlaps = box.x < rect.x + rect.w && rect.x < box.x + box.w && box.y < rect.y + rect.h && rect.y < box.y + box.h;
            expect(overlaps, `${frame.id} covers ${other.id}`).toBe(false);
          }
  };
  const lamp = (k: number) => part({ id: `R${k}`, kind: 'resistor', r: '10\\Omega' }, { id: `lamp${k}` });

  it('leaves room for a frame around each part in series and in parallel', () => {
    const battery = series([part(SOURCE), part({ id: 'Ri', kind: 'resistor', r: '1\\Omega' })], { id: 'battery', terminals: ['A', 'B'] });
    roomy(loop(battery, series([1, 2, 3, 4].map(lamp), { id: 'chain' })));
    roomy(loop(battery, parallel([1, 2, 3].map(lamp), { id: 'loads' })));
    roomy(loop(part(SOURCE, { id: 'source' }), series([lamp(1), parallel([lamp(2), series([lamp(3), lamp(4)])])])));
  });
});
