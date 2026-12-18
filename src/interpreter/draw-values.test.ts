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

  it('reads a list as long as the items as the item’s own inside each, but sum() as the list', () => {
    const values = { ...(OHM.values as object), p: { each: [2, 3, 5], is: 'item' }, share: { each: [2, 3, 5], is: 'p / sum(p)' } };
    const { values: drawn } = drawValues({ ...OHM, values }, 'ohm', 'lessons/ohm.yaml', 'ui', new Random('x'));
    const share = drawn.share;
    expect(share.kind === 'list' && share.items.map((v) => num(v).value)).toEqual([0.2, 0.3, 0.5]);
  });

  it('takes a value named alone as it is written, a decimal staying one', () => {
    const values = { ...(OHM.values as object), d: { draw: '11.6..11.6', unit: 'V' }, same: { is: 'd', unit: 'V', symbol: 'U_2' }, worked: { is: 'd * 1', unit: 'V' } };
    const { values: drawn } = drawValues({ ...OHM, values }, 'ohm', 'lessons/ohm.yaml', 'ui', new Random('x'));
    expect(num(drawn.same).exact).toBe('11.6');
    expect(num(drawn.same).symbol).toBe('U_2');
    expect(num(drawn.worked).exact).toBe('58/5');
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

describe('scenarios that shape the task', () => {
  const LESSON = {
    id: 'shape',
    family: 'B4',
    variants: { currents: {}, voltages: {} },
    scenarios: {
      gauge: { r0: 120, strain: '0.0005..0.003 step 0.0005', values: { r_x: { is: 'scenario.r0 * (1 + 2 * scenario.strain)', unit: 'Ω' } } },
      pt100: { temperature: '20..80 step 5', heating: true, values: { r_x: { is: '100 + 0.385 * scenario.temperature', unit: 'Ω' } } },
      short: { short: true, variants: ['currents'], require: ['k > 50'], circuit: { loop: [{ id: 'U', kind: 'voltageSource', u: 'u' }, { id: 'R', kind: 'resistor', r: 0.1 }] } },
    },
    values: { u: { is: 12, unit: 'V' }, r_x: { is: 1, unit: 'Ω' }, k: { draw: '1..100' }, extra: { is: 'r_x * 2' } },
    parts: [],
  };
  const draw = (variant: string, seed: string) => drawValues(LESSON, 'shape', 'lessons/shape.yaml', variant, new Random(seed));

  it('takes a scenario’s own values in place of the lesson’s, its flags false where left out, its require and variants', () => {
    const seen = new Set<string>();
    for (let k = 0; k < 40; k++) {
      const drawn = draw('currents', String(k));
      const { scenario, values } = drawn;
      seen.add(scenario!.id);
      const flags = (values.scenario as { fields: Record<string, { value: number }> }).fields;
      expect(flags.short.value).toBe(scenario!.id === 'short' ? 1 : 0);
      expect(flags.heating.value).toBe(scenario!.id === 'pt100' ? 1 : 0);
      if (scenario!.id === 'gauge') expect(num(values.r_x).value).toBeGreaterThan(120);
      if (scenario!.id === 'pt100') expect(num(values.r_x).value).toBeGreaterThanOrEqual(107.7);
      if (scenario!.id === 'short') expect(num(values.k).value).toBeGreaterThan(50);
      expect(num(values.extra).value).toBeCloseTo(2 * num(values.r_x).value, 9);
    }
    expect([...seen].sort()).toEqual(['gauge', 'pt100', 'short']);
    for (let k = 0; k < 20; k++) expect(draw('voltages', String(k)).scenario!.id).not.toBe('short');
  });
});

describe('picks', () => {
  const LESSON = {
    id: 'picks',
    family: 'M9',
    scenarios: { one: { voltages: [6, 9, 12, 24], shares: [0.1, 0.2, 0.35, 0.5], devices: [{ id: 'a', p: 1 }, { id: 'b', p: 2 }, { id: 'c', p: 3 }, { id: 'd', p: 4 }] } },
    values: {
      n: { draw: '2..4' },
      side: { pick: ['top', 'bottom'] },
      u1: { pick: 'scenario.voltages' },
      u2: { pick: 'scenario.voltages', except: 'u1' },
      heat: { chance: 0.4 },
      some: { sample: 'scenario.devices', count: '2..3' },
      order: { shuffle: ['u1', 'u2', 'n'] },
      share: { first: 'scenario.shares', where: 'item > 0.3' },
      big: { first: 'scenario.voltages', where: 'item > u1' },
    },
    parts: [],
  };
  it('draws whole numbers, coins, a pick other than another, flags, samples, shuffles and the first that fits', () => {
    let heats = 0;
    for (let k = 0; k < 60; k++) {
      const { values } = drawValues(LESSON, 'picks', 'lessons/picks.yaml', 'default', new Random(String(k)));
      const v = (name: string) => num(values[name]).value;
      expect([2, 3, 4]).toContain(v('n'));
      expect(['top', 'bottom']).toContain((values.side as { word: string }).word);
      expect(v('u2')).not.toBe(v('u1'));
      heats += v('heat');
      const some = values.some as { items: { id: string }[] };
      expect(some.items.length).toBeGreaterThanOrEqual(2);
      expect(new Set(some.items.map((i) => i.id)).size).toBe(some.items.length);
      expect((values.order as { items: { value: number }[] }).items.map((i) => i.value).sort()).toEqual([v('u1'), v('u2'), v('n')].sort());
      expect(v('share')).toBe(0.35);
      // u1 = 24 leaves nothing above it: drawn again.
      expect(v('big')).toBeGreaterThan(v('u1'));
    }
    expect(heats).toBeGreaterThan(10);
    expect(heats).toBeLessThan(40);
  });
});
