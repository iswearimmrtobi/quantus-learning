import { describe, expect, it } from 'vitest';
import { Random } from '@sdk/random';
import type { Station } from '@sdk/model';
import { loadEngineNow } from '../test/engine';
import { sheetChecks } from '../test/family-tests';
import type { Data } from '../format/lesson';
import { drawValues } from './draw-values';
import './forms';
import type { Locales } from './locales';
import { sheetOf } from './sheet';

loadEngineNow();

const H = ['h', 'h', 'h'];
const r = (id: string, value: string) => ({ id, kind: 'resistor', r: value });

const NETWORK: Data = {
  id: 'network',
  family: 'B7',
  values: {
    u: { draw: '6..24 step 6', unit: 'V', symbol: 'U' },
    r1: { draw: '10..50 step 10', unit: 'Ω', symbol: 'R_1' },
    r2: { is: 100, unit: 'Ω', symbol: 'R_2' },
    r3: { is: 150, unit: 'Ω', symbol: 'R_3' },
    t: { is: 2, unit: 'h', symbol: 't' },
    i: { is: 'u / (r1 + r2 * r3 / (r2 + r3))', unit: 'A', symbol: 'I' },
    p: { is: 'u * i', unit: 'W', symbol: 'P' },
    w: { is: 'p * t', unit: 'Wh', symbol: 'W' },
    n: { draw: '20..60' },
    rt: { 'resistance-of': 'circuit', unit: 'Ω', symbol: 'R' },
    rb: { is: 'r1 + r2', unit: 'Ω', symbol: "R'" },
    back: { is: '-i', unit: 'A', symbol: 'I_b' },
    ud: { is: 'r1 * i', unit: 'V', symbol: 'U_1' },
  },
  circuit: { loop: [{ id: 'U', kind: 'voltageSource', u: 'u' }, r('R1', 'r1'), { parallel: [r('R2', 'r2'), r('R3', 'r3')] }] },
  text: 'text',
  parts: [
    {
      title: 'part',
      stations: [
        { given: ['u', 'r1', 'r2', 'r3', 't'] },
        { asked: ['p', 'w'] },
        { value: { id: 'p3', part: 'R3', quantity: 'power', working: { reduce: 'circuit' }, hints: H } },
        { value: { id: 'power', of: 'p', formula: 'u * i', working: { reduce: 'circuit' }, hints: H } },
        { value: { id: 'energy', of: 'w', formula: 'p * t', working: ['power'], hints: H } },
        { value: { id: 'cost', of: 'w', formula: 'p * t', working: [{ of: 'p', formula: 'u * i' }], hints: H } },
        { value: { id: 'drop', of: 'ud', formula: '-r1 * back', hints: H } },
        { table: { id: 'table', working: { reduce: 'circuit' }, hints: H } },
        { value: { id: 'seen', of: 'rt', between: 'U', working: { reduce: 'circuit' }, hints: H } },
        { value: { id: 'broken', of: 'rb', between: 'U', change: { R3: 'remove' }, working: { reduce: 'circuit' }, hints: H } },
        { number: { id: 'binary', value: 'n', format: { base: 2 }, working: { division: 'n', base: 2 }, hints: H } },
      ],
    },
  ],
};

/** The network fed by a current source: the reduction goes down from its current. */
const FED: Data = {
  ...NETWORK,
  id: 'fed',
  values: {
    i0: { draw: '1..3', unit: 'A', symbol: 'I' },
    r1: { draw: '10..50 step 10', unit: 'Ω', symbol: 'R_1' },
    r2: { is: 100, unit: 'Ω', symbol: 'R_2' },
    r3: { is: 150, unit: 'Ω', symbol: 'R_3' },
    us: { is: 'i0 * (r1 + r2 * r3 / (r2 + r3))', unit: 'V', symbol: 'U' },
  },
  circuit: { loop: [{ id: 'U', kind: 'currentSource', i: 'i0' }, r('R1', 'r1'), { parallel: [r('R2', 'r2'), r('R3', 'r3')] }] },
  parts: [
    {
      title: 'part',
      stations: [
        { given: ['i0', 'r1', 'r2', 'r3'] },
        { asked: ['us'] },
        { value: { id: 'supply', of: 'us', part: 'U', working: { reduce: 'circuit' }, hints: H } },
        { value: { id: 'p3', part: 'R3', quantity: 'power', working: { reduce: 'circuit' }, hints: H } },
      ],
    },
  ],
};

/** Two resistors in parallel on the supply: its voltage is theirs, and one broken leaves the other alone. */
const SIDE: Data = {
  id: 'side',
  family: 'B7',
  values: {
    u: { draw: '6..24 step 6', unit: 'V', symbol: 'U' },
    r2: { is: 100, unit: 'Ω', symbol: 'R_2' },
    r3: { is: 150, unit: 'Ω', symbol: 'R_3' },
    i: { is: 'u * (r2 + r3) / (r2 * r3)', unit: 'A', symbol: 'I' },
    rb: { is: 'r2', unit: 'Ω', symbol: "R'" },
  },
  circuit: { loop: [{ id: 'U', kind: 'voltageSource', u: 'u' }, { parallel: [r('R2', 'r2'), r('R3', 'r3')] }] },
  text: 'text',
  parts: [
    {
      title: 'part',
      stations: [
        { given: ['u', 'r2', 'r3'] },
        { asked: ['i'] },
        { table: { id: 'table', working: { reduce: 'circuit' }, hints: H } },
        { value: { id: 'broken', of: 'rb', between: 'U', change: { R3: 'remove' }, working: { reduce: 'circuit' }, hints: H } },
      ],
    },
  ],
};

const BRIDGE: Data = {
  id: 'bridge',
  family: 'B23',
  values: {
    u: { is: 12, unit: 'V', symbol: 'U' },
    r1: { is: 10, unit: 'Ω', symbol: 'R_1' },
    r2: { is: 20, unit: 'Ω', symbol: 'R_2' },
    r3: { is: 30, unit: 'Ω', symbol: 'R_3' },
    r4: { is: 40, unit: 'Ω', symbol: 'R_4' },
    r5: { draw: '50..90 step 10', unit: 'Ω', symbol: 'R_5' },
    delta: { 'delta-of': 'circuit', side: 'top' },
    rd: { is: 'r3 * r5 / (r1 + r3 + r5)', unit: 'Ω', symbol: 'R_D' },
  },
  circuit: { bridge: { source: { id: 'U', kind: 'voltageSource', u: 'u' }, arms: [r('R1', 'r1'), r('R2', 'r2'), r('R3', 'r3'), r('R4', 'r4')], middle: r('R5', 'r5') } },
  text: 'text',
  parts: [{ title: 'part', stations: [{ given: ['u', 'r1', 'r2', 'r3', 'r4', 'r5'] }, { asked: ['rd'] }, { value: { id: 'star', of: 'rd', working: { star: 'delta' }, hints: H } }] }],
};

/** A random network of a drawn count, and an R–2R ladder of drawn rungs: their reductions too. */
const RANDOM: Data = {
  id: 'random',
  family: 'B7',
  values: {
    u: { is: 12, unit: 'V', symbol: 'U' },
    n: { draw: '3..5' },
    rs: { repeat: 'n', pick: [10, 22, 47], unit: 'Ω', symbol: 'R_#' },
    i: { is: 0, unit: 'A', symbol: 'I' },
  },
  circuit: { network: { source: { id: 'U', kind: 'voltageSource', u: 'u' }, count: 'n', values: 'rs' } },
  text: 'text',
  parts: [{ title: 'part', stations: [{ given: ['u', 'rs'] }, { asked: ['i'] }, { value: { id: 'current', part: 'U', quantity: 'current', working: { reduce: 'circuit' }, hints: H } }] }],
};
const LADDER: Data = {
  id: 'ladder',
  family: 'B7',
  values: { u: { is: 5, unit: 'V', symbol: 'U' }, k: { draw: '1..3' }, r: { is: 1000, unit: 'Ω', symbol: 'R' }, r2: { is: '2 * r', unit: 'Ω', symbol: 'R_p' }, i: { is: 0, unit: 'A', symbol: 'I' } },
  circuit: { ladder: { source: { id: 'U', kind: 'voltageSource', u: 'u' }, rungs: 'k', r: 'r' } },
  text: 'text',
  parts: [{ title: 'part', stations: [{ given: ['u', 'r', 'r2'] }, { asked: ['i'] }, { value: { id: 'current', part: 'U', quantity: 'current', working: { reduce: 'circuit' }, hints: H } }] }],
};

const EN = {
  network: {
    title: 'Network',
    text: '{u} on {r1}, {r2} and {r3}, for {t}.',
    part: 'Part',
    h: 'Hint',
    p3: { title: 'P3', question: 'The power of R3?' },
    power: { question: 'The power?' },
    energy: { question: 'The energy?' },
    cost: { title: 'Cost', question: 'The energy, from the power?' },
    drop: { title: 'Drop', question: 'The drop?' },
    binary: { title: 'Binary', question: 'In binary?' },
    seen: { question: 'What does the supply see?' },
    table: { title: 'Table', question: 'Each resistor?' },
    broken: { question: 'And with R3 broken?' },
  },
  side: { title: 'Side', text: '{u} on {r2} and {r3}.', part: 'Part', h: 'Hint', table: { title: 'Table', question: 'Each resistor?' }, broken: { question: 'And with R3 broken?' } },
  fed: { title: 'Fed', text: '{i0} into {r1}, {r2} and {r3}.', part: 'Part', h: 'Hint', supply: { question: 'The voltage?' }, p3: { title: 'P3', question: 'The power of R3?' } },
  random: { title: 'Random', text: '{u} on {rs|list}.', part: 'Part', h: 'Hint', current: { question: 'The current?' } },
  ladder: { title: 'Ladder', text: '{u} on {r} and {r2}.', part: 'Part', h: 'Hint', current: { question: 'The current?' } },
  bridge: { title: 'Bridge', text: '{u} on {r1}, {r2}, {r3}, {r4} and {r5}.', part: 'Part', h: 'Hint', star: { question: 'The star resistor at D?' } },
};
const LOCALES: Locales = { languages: ['en', 'de'], fallback: 'en', files: { en: EN, de: EN } };

const sheet = (lesson: Data, seed: string) => sheetOf(drawValues(lesson, lesson.id as string, `lessons/${lesson.id}.yaml`, 'default', new Random(seed)), LOCALES, lesson);
const station = (stations: Station[], id: string) => stations.find((s) => s.id === id)!;

describe('workings', () => {
  const stations = sheet(NETWORK, '1').parts[0].stations;

  it('reduces the network merge by merge, then goes down it to what is asked', () => {
    const lines = station(stations, 'p3').working!.map((s) => s.quantity);
    expect(lines.slice(0, 3)).toEqual(['R_R2_R3', 'R_R1_R2_R3', 'I_R1_R2_R3']);
    expect(lines.at(-1)).toBe('P_R3');
    expect(lines).not.toContain('P_R2');
  });

  it('ends at the resistance between the source’s terminals, and leaves a broken part out', () => {
    expect(station(stations, 'seen').working!.map((s) => s.quantity)).toEqual(['R_R2_R3', 'R_R1_R2_R3']);
    expect(station(stations, 'broken').working!.map((s) => s.quantity)).toEqual(['R_R1_R2']);
  });

  it('tables every resistor of the circuit where no rows are written, by its symbol', () => {
    expect(station(stations, 'table').check).toMatchObject({ type: 'table', rows: [{ part: 'R1', symbol: 'R_{1}' }, { part: 'R2', symbol: 'R_{2}' }, { part: 'R3', symbol: 'R_{3}' }] });
  });

  it('goes down from the current of a current source', () => {
    const fed = sheet(FED, '1').parts[0].stations;
    const supply = station(fed, 'supply').working!;
    expect(supply.at(-1)).toMatchObject({ quantity: 'U_R1_R2_R3', names: { U_R1_R2_R3: 'U' } });
    expect(station(fed, 'p3').working!.at(-1)!.quantity).toBe('P_R3');
  });

  it('puts the lines of the stations it names first', () => {
    const power = station(stations, 'power').working!;
    const energy = station(stations, 'energy').working!;
    expect(energy.slice(0, power.length)).toEqual(power);
    expect(energy.at(-1)!.quantity).toBe('w');
  });

  it('chains nothing for a station when: leaves out, though another has its id', () => {
    const parts = structuredClone(NETWORK.parts) as Data[];
    (parts[0].stations as Data[]).push({ value: { id: 'energy', when: 'n < 0', of: 'w', formula: 'p * t', working: ['nowhere'], hints: H } });
    const energy = station(sheet({ ...NETWORK, parts }, '1').parts[0].stations, 'energy').working!;
    expect(energy.at(-1)!.quantity).toBe('w');
  });

  it('puts a line of its own first, a value worked out by its formula', () => {
    expect(station(stations, 'cost').working!.map((s) => s.quantity)).toEqual(['p', 'w']);
  });

  it('writes a negative value put in in brackets', () => {
    expect(station(stations, 'drop').solution.en).toContain('\\cdot \\left(-');
  });

  it('carries what an earlier line works out, not putting it in again', () => {
    const [power, energy] = station(stations, 'cost').working!;
    expect(Object.keys(power!.values ?? {})).toEqual(['u', 'i']);
    expect(Object.keys(energy!.values ?? {})).toEqual(['t']);
  });

  it('chains the stations a switch names for the variant, none where it names none', () => {
    const lesson = { ...NETWORK, variants: { chained: {}, alone: {} } } as Data;
    const parts = structuredClone(lesson.parts) as Data[];
    ((parts[0].stations as Data[])[4].value as Data).working = { chained: ['power'], alone: [] };
    const energy = (variant: string) =>
      station(sheetOf(drawValues({ ...lesson, parts }, 'network', 'lessons/network.yaml', variant, new Random('1')), LOCALES, { ...lesson, parts }).parts[0].stations, 'energy').working!;
    expect(energy('chained').length).toBeGreaterThan(1);
    expect(energy('alone').map((s) => s.quantity)).toEqual(['w']);
  });

  it('divides a number by its base line by line', () => {
    const lines = station(stations, 'binary').working!.map((s) => s.line);
    expect(lines.at(-1)).toBe('1 = 0 \\cdot 2 + 1');
  });

  it('works out the star resistors of a delta', () => {
    const working = station(sheet(BRIDGE, '1').parts[0].stations, 'star').working!;
    expect(working.map((s) => s.quantity)).toEqual(['R_A', 'R_C', 'R_D']);
  });
});

describe('network sheets', () => {
  for (const seed of ['1', '2']) describe(`?seed=${seed}`, () => sheetChecks(sheet(NETWORK, seed)));
});

describe('a network in parallel on its supply', () => {
  it('writes the supply voltage down as theirs, and one left alone as the resistance', () => {
    const stations = sheet(SIDE, '1').parts[0].stations;
    expect(station(stations, 'table').working![1]).toMatchObject({ quantity: 'U_R2_R3', formula: '\\sym{U_U}' });
    expect(station(stations, 'broken').working!.map((s) => s.quantity)).toEqual(['R_net']);
  });
  for (const seed of ['1', '2']) describe(`?seed=${seed}`, () => sheetChecks(sheet(SIDE, seed)));
});

describe('current-fed sheets', () => {
  for (const seed of ['1', '2']) describe(`?seed=${seed}`, () => sheetChecks(sheet(FED, seed)));
});

describe('bridge sheets', () => {
  for (const seed of ['1', '2']) describe(`?seed=${seed}`, () => sheetChecks(sheet(BRIDGE, seed)));
});

describe('a network of a drawn count, a ladder of drawn rungs', () => {
  it('lays the count drawn out and reduces it', () => {
    for (const seed of ['1', '2', '3']) {
      const drawn = sheet(RANDOM, seed);
      const parts = (drawn.figure as { circuit: { id: string }[] }).circuit.filter((e) => /^R\d$/.test(e.id));
      const working = station(drawn.parts[0].stations, 'current').working!;
      expect(working.filter((s) => s.quantity?.startsWith('R_')).length).toBe(parts.length - 1);
    }
  });
  for (const seed of ['1', '2']) {
    describe(`random ?seed=${seed}`, () => sheetChecks(sheet(RANDOM, seed)));
    describe(`ladder ?seed=${seed}`, () => sheetChecks(sheet(LADDER, seed)));
  }
});
