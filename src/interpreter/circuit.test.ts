import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { Random } from '@sdk/random';
import { buildPack } from '../format/build';
import { examplePack } from '../format/example-pack';
import { loadEngineForTests } from '../test/engine';
import { circuitFigure } from './circuit';
import { drawValues } from './draw-values';
import { localesOf } from './locales';
import type { NumberValue } from './values';

beforeAll(loadEngineForTests);

const PACK = buildPack(examplePack()).pack!;
const LOCALES = localesOf(PACK);

describe('the circuit of a sheet', () => {
  it('lays out the loop with its frames labelled, the variant open, the values exact', async () => {
    const drawn = drawValues(PACK.lessons.ohm, 'ohm', 'lessons/ohm.yaml', 'ui', new Random('toast'));
    const figure = circuitFigure(drawn, LOCALES)!;
    expect(figure.open).toEqual(['R']);
    expect(figure.frames.map((f) => f.id)).toEqual(['source', 'device']);
    expect(figure.frameCards).toEqual({ source: 'quantities', device: 'ohm' });
    const device = figure.frames[1].label;
    expect(device.en).toMatch(/^[A-Z]/);
    expect(device.en).not.toMatch(/^The /);
    expect(figure.caption.en).toBe('Tap the label of a frame to see what it stands for.');
    const resistor = figure.circuit.find((e) => e.id === 'R')!;
    expect(resistor.r).toMatch(/\\Omega$/);
    // Exactly u / i, as Quantus reads it; and the engine solves it.
    const { u, i } = drawn.values as Record<string, NumberValue>;
    const ratio = await api.evaluate(`\\frac{${resistor.r}}{\\frac{${u.value}}{${i.value}}\\,\\Omega}`);
    expect(Number(ratio.result)).toBe(1);
    expect((await api.solveKirchhoff(toKirchhoffRequest(figure.circuit))).error).toBeFalsy();
  });
});

describe('the further topologies', () => {
  const drawn = (circuit: object, values: object = {}) => ({ ...drawValues({ ...PACK.lessons.ohm, circuit, values: { ...(PACK.lessons.ohm.values as object), ...values } }, 'ohm', 'lessons/ohm.yaml', 'ui', new Random('x')) });
  const solves = async (elements: Parameters<typeof toKirchhoffRequest>[0]) => expect((await api.solveKirchhoff(toKirchhoffRequest(elements))).error).toBeFalsy();
  const r = (id: string, value: number | string) => ({ id, kind: 'resistor', r: value });

  it('stacks a list of parts above a source in series', async () => {
    const figure = circuitFigure(drawn({ thevenin: { sources: [{ id: 'U', kind: 'voltageSource', u: 12 }], above: [[r('Ra', 1), r('R1', 10)]], middle: r('R2', 22), load: r('RL', 8) } }), LOCALES)!;
    expect(figure.circuit.filter((e) => e.kind !== 'wire').map((e) => e.id).sort()).toEqual(['R1', 'R2', 'RL', 'Ra', 'U']);
    await solves(figure.circuit);
  });

  it('frames a network across branches as laid, its terminals A and B where the load meets it', () => {
    const figure = circuitFigure(
      drawn({
        thevenin: { sources: [{ id: 'U', kind: 'voltageSource', u: 12 }], above: [r('R1', 100)], middle: r('R2', 220), load: r('RL', 47) },
        frames: [{ id: 'network', parts: ['U', 'R1', 'R2'], card: { by: 'r', else: 'thevenin' } }],
      }),
      LOCALES,
    )!;
    const network = figure.frames.find((f) => f.id === 'network')!;
    expect(network.members).toEqual(expect.arrayContaining(['U', 'R1', 'R2']));
    expect(network.members).not.toContain('RL');
    expect(network.terminals.map((t) => t.name)).toEqual(['A', 'B']);
    // Its card a switch, chosen.
    expect(figure.frameCards).toEqual({ network: 'thevenin' });
  });

  it('lays out two loops side by side, each branch a list of parts', async () => {
    const figure = circuitFigure(
      drawn({ 'two-loop': { left: [{ id: 'V1', kind: 'voltageSource', u: 12 }, r('R1', 10)], middle: [r('R3', 47)], right: [{ id: 'V2', kind: 'voltageSource', u: 'u' }, r('R2', 22)] } }),
      LOCALES,
    )!;
    expect(figure.circuit.filter((e) => e.kind !== 'wire').map((e) => e.id).sort()).toEqual(['R1', 'R2', 'R3', 'V1', 'V2']);
    await solves(figure.circuit);
  });

  it('frames a part alone as `frames:` writes it, with its terminals', () => {
    const figure = circuitFigure(
      drawn({
        'two-loop': { left: [{ id: 'V1', kind: 'voltageSource', u: 12 }, r('R1', 10)], middle: [r('R3', 47)], right: [{ id: 'V2', kind: 'voltageSource', u: 'u' }, r('R2', 22)] },
        frames: [{ id: 'load', parts: ['R3'], terminals: ['A', 'B'] }],
      }),
      LOCALES,
    )!;
    const load = figure.frames.find((f) => f.id === 'load')!;
    expect(load.members).toContain('R3');
    expect(load.terminals.map((t) => t.name)).toEqual(['A', 'B']);
  });

  it('lays out a bridge with and without its middle, a frame around a run of parts', async () => {
    const arms = [r('R1', 100), r('R2', 200), r('R3', 150), r('R4', 'r')];
    const source = { id: 'U', kind: 'voltageSource', u: 'u', frame: 'source', label: 'scenario.source' };
    const open = circuitFigure(drawn({ bridge: { source, arms } }), LOCALES)!;
    expect(open.circuit.some((e) => e.id === 'R5')).toBe(false);
    const closed = circuitFigure(drawn({ bridge: { source, arms, middle: r('R5', 50) } }), LOCALES)!;
    expect(closed.circuit.some((e) => e.id === 'R5')).toBe(true);
    expect(closed.frames.map((f) => f.id)).toEqual(['source']);
    await solves(open.circuit);
    await solves(closed.circuit);
  });

  it('takes a circuit drawn in Quantus, its fields bound to values exactly', () => {
    const elements = [{ id: 'R1', kind: 'resistor', x: 0, y: 0, rotation: 0, r: '1' }];
    const figure = circuitFigure(drawn({ elements, bind: { 'R1.r': 'u / i' }, frames: [{ id: 'load', parts: ['R1'], label: 'scenario.device' }] }), LOCALES)!;
    expect(figure.circuit[0].r).toMatch(/\\Omega$/);
    expect(figure.circuit[0].r).not.toBe('1');
    expect(figure.frames[0]).toMatchObject({ id: 'load', members: ['R1'] });
  });
});

describe('the topologies written shorter', () => {
  const drawn = (circuit: object, values: object = {}) => ({ ...drawValues({ ...PACK.lessons.ohm, circuit, values: { ...(PACK.lessons.ohm.values as object), ...values } }, 'ohm', 'lessons/ohm.yaml', 'ui', new Random('x')) });
  const solve = async (elements: Parameters<typeof toKirchhoffRequest>[0]) => {
    const solved = await api.solveKirchhoff(toKirchhoffRequest(elements));
    expect(solved.error).toBeFalsy();
    return solved;
  };
  const ids = (figure: ReturnType<typeof circuitFigure>) => figure!.circuit.filter((e) => e.kind !== 'wire').map((e) => e.id).sort();
  const r = (id: string, value: number | string) => ({ id, kind: 'resistor', r: value });
  const source = { id: 'U', kind: 'voltageSource', u: 'u', frame: 'source', label: 'scenario.source' };

  it('lays out a divider with and without its load', async () => {
    const bare = circuitFigure(drawn({ divider: { source, top: r('R1', 100), bottom: r('R2', 200) } }), LOCALES)!;
    expect(ids(bare)).toEqual(['R1', 'R2', 'U']);
    const loaded = circuitFigure(drawn({ divider: { source, top: r('R1', 100), bottom: r('R2', 200), load: r('RL', 1000) } }), LOCALES)!;
    expect(ids(loaded)).toEqual(['R1', 'R2', 'RL', 'U']);
    await solve(bare.circuit);
    await solve(loaded.circuit);
  });

  it('lays out a load on a line, its cores in frames out and back, the inner resistance in the source’s frame', async () => {
    const figure = circuitFigure(drawn({ line: { source, load: r('RL', 'r'), core: { r: 0.5 }, inner: 0.2, out: 'scenario.source' } }), LOCALES)!;
    expect(figure.frames.find((f) => f.id === 'out')!.label.en).toBe(figure.frames.find((f) => f.id === 'source')!.label.en);
    expect(ids(figure)).toEqual(['L1', 'L2', 'RL', 'Ri', 'U']);
    expect(figure.frames.map((f) => [f.id, f.members.filter((m) => !/^W\d/.test(m)).sort()])).toEqual(
      expect.arrayContaining([
        ['out', ['L1']],
        ['back', ['L2']],
        ['source', ['Ri', 'U']],
      ]),
    );
    await solve(figure.circuit);
  });

  it('lays out the R–2R ladder of its rungs', async () => {
    const figure = circuitFigure(drawn({ ladder: { source, rungs: 3, r: 1000 } }), LOCALES)!;
    expect(ids(figure)).toEqual(['Rp1', 'Rp2', 'Rp3', 'Rs1', 'Rs2', 'Rt', 'U']);
    await solve(figure.circuit);
  });

  it('lays out a random network of its values, the same each time', async () => {
    const spec = { network: { source, count: 5, values: 'rs' } };
    const values = { rs: { repeat: 5, is: 100, unit: 'Ω' } };
    const once = circuitFigure(drawn(spec, values), LOCALES)!;
    expect(ids(once)).toEqual(['R1', 'R2', 'R3', 'R4', 'R5', 'U']);
    expect(circuitFigure(drawn(spec, values), LOCALES)!.circuit).toEqual(once.circuit);
    await solve(once.circuit);
    const picked = circuitFigure(drawn({ network: { source, count: 4, values: [47, 100, 220] } }), LOCALES)!;
    expect(ids(picked)).toEqual(['R1', 'R2', 'R3', 'R4', 'U']);
    await solve(picked.circuit);
  });

  it('lays out a Thévenin network of one and of two sources, the load at the right', async () => {
    const one = circuitFigure(drawn({ thevenin: { sources: [source], above: [r('R1', 100)], middle: r('R2', 200), load: r('RL', 'r') } }), LOCALES)!;
    expect(ids(one)).toEqual(['R1', 'R2', 'RL', 'U']);
    await solve(one.circuit);
    const two = circuitFigure(drawn({ thevenin: { sources: [source, { id: 'U2', kind: 'voltageSource', u: 6 }], above: [r('R1', 100), r('R3', 47)], middle: r('R2', 200), load: r('RL', 'r') } }), LOCALES)!;
    expect(ids(two)).toEqual(['R1', 'R2', 'R3', 'RL', 'U', 'U2']);
    await solve(two.circuit);
  });

  it('repeats a part, numbered', async () => {
    const figure = circuitFigure(drawn({ loop: [source, { repeat: 3, part: { id: 'R#', kind: 'resistor', r: 10 } }] }), LOCALES)!;
    expect(ids(figure)).toEqual(['R1', 'R2', 'R3', 'U']);
    await solve(figure.circuit);
  });

  it('opens a part where its open expression holds', () => {
    const open = (variant: string) => circuitFigure(drawValues({ ...PACK.lessons.ohm, circuit: { loop: [source, { repeat: 2, part: { id: 'R#', kind: 'resistor', r: 10, open: 'variant == ui' } }] } }, 'ohm', 'lessons/ohm.yaml', variant, new Random('x')), LOCALES)!.open;
    expect(open('ui')).toEqual(expect.arrayContaining(['R1', 'R2']));
    expect(open('ur') ?? []).not.toContain('R1');
  });

  it('frames every part a repeated one was written out as', () => {
    const figure = circuitFigure(drawn({ loop: [source, { repeat: 3, part: { id: 'R#', kind: 'resistor', r: 10 } }], frames: [{ id: 'chain', parts: ['R#'], label: 'scenario.device' }] }), LOCALES)!;
    expect(figure.frames.find((f) => f.id === 'chain')?.members.filter((id) => id.startsWith('R'))).toEqual(['R1', 'R2', 'R3']);
  });

  it('frames parts no run holds around them as laid: a loaded divider’s R1 and R2, the load outside', () => {
    const divider = { divider: { source, top: r('R1', 10), bottom: r('R2', 10), load: r('RL', 100) }, frames: [{ id: 'divider', parts: ['R1', 'R2'], box: true, label: 'scenario.device' }] };
    const frame = circuitFigure(drawn(divider), LOCALES)!.frames.find((f) => f.id === 'divider')!;
    expect(frame.members).toEqual(expect.arrayContaining(['R1', 'R2']));
    expect(frame.members).not.toContain('RL');
    expect(frame.members.some((id) => /^W/.test(id))).toBe(true);
  });
});

describe('parts and frames', () => {
  const drawn = (circuit: object) => drawValues({ ...PACK.lessons.ohm, circuit }, 'ohm', 'lessons/ohm.yaml', 'ui', new Random('x'));

  it('draws a current source, a part flipped, a rated part, open and box frames with named terminals', async () => {
    const figure = circuitFigure(
      drawn({
        loop: [
          { id: 'I', kind: 'currentSource', i: 0.5, frame: 'feed', terminals: ['A', 'B'] },
          { id: 'U2', kind: 'voltageSource', u: 2, flipped: true },
          { id: 'L', kind: 'resistor', ratedU: 'u', ratedP: 6, frame: 'lamp', box: true },
          { id: 'R', kind: 'resistor', r: 'r' },
        ],
      }),
      LOCALES,
    )!;
    const byId = Object.fromEntries(figure.circuit.map((e) => [e.id, e]));
    expect(byId.I.i).toMatch(/A$/);
    expect(byId.L.ratedU).toMatch(/V$/);
    expect(byId.L.ratedP).toMatch(/W$/);
    expect(byId.L).not.toHaveProperty('box');
    expect(figure.frames.find((f) => f.id === 'feed')!.terminals.map((t) => t.name)).toEqual(['A', 'B']);
    expect(figure.frames.find((f) => f.id === 'lamp')).toMatchObject({ closed: true });
    expect(figure.frames.find((f) => f.id === 'feed')).not.toHaveProperty('closed');
    const plain = circuitFigure(drawn({ loop: [{ id: 'U2', kind: 'voltageSource', u: 2 }, { id: 'R', kind: 'resistor', r: 'r' }] }), LOCALES)!;
    const turned = circuitFigure(drawn({ loop: [{ id: 'U2', kind: 'voltageSource', u: 2, flipped: true }, { id: 'R', kind: 'resistor', r: 'r' }] }), LOCALES)!;
    expect(turned.circuit.find((e) => e.id === 'U2')!.rotation).not.toBe(plain.circuit.find((e) => e.id === 'U2')!.rotation);
    expect((await api.solveKirchhoff(toKirchhoffRequest(figure.circuit))).error).toBeFalsy();
  });
});
