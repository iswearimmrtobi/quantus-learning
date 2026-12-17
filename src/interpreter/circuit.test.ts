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

  it('lays out two loops side by side, each branch a list of parts', async () => {
    const figure = circuitFigure(
      drawn({ 'two-loop': { left: [{ id: 'V1', kind: 'voltageSource', u: 12 }, r('R1', 10)], middle: [r('R3', 47)], right: [{ id: 'V2', kind: 'voltageSource', u: 'u' }, r('R2', 22)] } }),
      LOCALES,
    )!;
    expect(figure.circuit.filter((e) => e.kind !== 'wire').map((e) => e.id).sort()).toEqual(['R1', 'R2', 'R3', 'V1', 'V2']);
    await solves(figure.circuit);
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
