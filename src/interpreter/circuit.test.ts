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
