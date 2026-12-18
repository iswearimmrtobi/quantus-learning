import { describe, expect, it } from 'vitest';
import type { EditorElement } from '@quantus/circuit/model';
import { Random } from '@sdk/random';
import { buildPack } from '../format/build';
import { examplePack } from '../format/example-pack';
import { loadEngineNow } from '../test/engine';
import { drawValues } from './draw-values';
import './forms';
import { pictureOf } from './pictures';
import type { NumberValue, RecordValue } from './values';

loadEngineNow();

const PACK = buildPack(examplePack()).pack!;
const OHM = PACK.lessons.ohm;

const drawn = (circuit: object, pictures: object = {}, values: object = {}) =>
  drawValues({ ...OHM, circuit, pictures, values: { ...(OHM.values as object), ...values } }, 'ohm', 'lessons/ohm.yaml', 'ui', new Random('x'));

const parts = (elements: EditorElement[]) => elements.filter((e) => e.kind !== 'wire').map((e) => `${e.id}:${e.kind}`).sort();
const wires = (elements: EditorElement[]) => elements.filter((e) => e.kind === 'wire').length;

describe('circuits for pictures', () => {
  const loop = { loop: [{ id: 'U', kind: 'voltageSource', u: 'u' }, { id: 'Ri', kind: 'resistor', r: 0.5 }, { id: 'R', kind: 'resistor', r: 'r' }, { id: 'R2', kind: 'resistor', r: 10 }] };
  const pictures = {
    opened: { open: ['U', 'R2'] },
    shorted: { bridge: 'R' },
    across: { short: 'R' },
    ideal: { swap: { Ri: 'wire' } },
    current: { swap: { U: 'currentSource' } },
    side: { arrange: 'parallel' },
    without: { remove: 'R2' },
  };
  const sheet = drawn(loop, pictures);
  const circuit = pictureOf('circuit', sheet);

  it('gives the lesson’s own circuit', () => {
    expect(parts(circuit)).toEqual(['R2:resistor', 'R:resistor', 'Ri:resistor', 'U:voltageSource']);
  });

  it('cuts the wire between two parts', () => {
    const opened = pictureOf('opened', sheet);
    expect(parts(opened)).toEqual(parts(circuit));
    expect(wires(opened)).toBe(wires(circuit) - 1);
  });

  it('bridges a part, swaps one for a wire or another kind', () => {
    expect(parts(pictureOf('shorted', sheet))).toEqual(['R2:resistor', 'Ri:resistor', 'U:voltageSource']);
    expect(pictureOf('shorted', sheet).find((e) => e.id === 'R')!.kind).toBe('wire');
    expect(parts(pictureOf('ideal', sheet))).toEqual(['R2:resistor', 'R:resistor', 'U:voltageSource']);
    expect(parts(pictureOf('current', sheet))).toEqual(['R2:resistor', 'R:resistor', 'Ri:resistor', 'U:currentSource']);
  });

  it('lays a wire across a part, the part still drawn', () => {
    const across = pictureOf('across', sheet);
    expect(parts(across)).toEqual(parts(circuit));
    expect(across.find((e) => e.id === 'R_short')!.kind).toBe('wire');
    expect(wires(across)).toBeGreaterThan(wires(circuit));
  });

  it('puts the parts side by side, and leaves one out', () => {
    const side = pictureOf('side', sheet);
    expect(parts(side)).toEqual(parts(circuit));
    const xs = new Set(side.filter((e) => e.kind !== 'wire').map((e) => e.x));
    expect(xs.size).toBe(4);
    expect(parts(pictureOf('without', sheet))).toEqual(['R:resistor', 'Ri:resistor', 'U:voltageSource']);
  });

  it('names a picture the lesson does not have', () => {
    expect(() => pictureOf('blue', sheet)).toThrow(/no picture blue/);
  });
});

describe('the delta of a bridge', () => {
  const bridge = {
    bridge: {
      source: { id: 'U', kind: 'voltageSource', u: 'u' },
      arms: [{ id: 'R1', kind: 'resistor', r: 10 }, { id: 'R2', kind: 'resistor', r: 20 }, { id: 'R3', kind: 'resistor', r: 30 }, { id: 'R4', kind: 'resistor', r: 40 }],
      middle: { id: 'R5', kind: 'resistor', r: 50 },
    },
  };

  it('gives the members, corners and the arms kept of either side', () => {
    for (const [side, members, corners, kept] of [
      ['top', ['R1', 'R3', 'R5'], ['A', 'C', 'D'], ['R2', 'R4']],
      ['bottom', ['R2', 'R4', 'R5'], ['B', 'C', 'D'], ['R1', 'R3']],
    ] as const) {
      const delta = drawn(bridge, {}, { side: { pick: [side] }, delta: { 'delta-of': 'circuit', side: 'side' } }).values.delta as RecordValue;
      const ids = (name: string) => (delta.fields[name] as { items: RecordValue[] }).items.map((x) => x.id);
      expect(ids('members')).toEqual(members);
      expect((delta.fields.corners as { items: { word: string }[] }).items.map((x) => x.word)).toEqual(corners);
      expect(ids('kept')).toEqual(kept);
      expect(((delta.fields.members as { items: RecordValue[] }).items[2].fields.r as NumberValue).value).toBe(50);
    }
  });
});

describe('what a network shows its source', () => {
  const network = {
    loop: [
      { id: 'U', kind: 'voltageSource', u: 'u' },
      { id: 'R1', kind: 'resistor', r: 10 },
      { parallel: [{ id: 'R2', kind: 'resistor', r: 30 }, { series: [{ id: 'R3', kind: 'resistor', r: 40 }, { id: 'R4', kind: 'resistor', r: 20 }] }] },
    ],
  };
  const values = { total: { 'resistance-of': 'circuit', unit: 'Ω', symbol: 'R' }, broken: { 'parallel-part': 'circuit' }, left: { 'resistance-of': 'circuit', without: 'broken', unit: 'Ω' } };

  it('works out its resistance', () => {
    expect((drawn(network, {}, values).values.total as NumberValue).value).toBeCloseTo(30, 12);
  });

  it('names a part in parallel whose break leaves it joined, by its id and resistance', () => {
    const broken = drawn(network, {}, values).values.broken as RecordValue;
    expect(broken.id).toBe('R3');
    expect(broken.fields.r).toMatchObject({ value: 40, unit: 'Ω', symbol: 'R_{3}' });
    expect((drawn(network, {}, values).values.left as NumberValue).value).toBeCloseTo(40, 12);
  });
});
