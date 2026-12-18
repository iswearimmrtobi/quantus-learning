import { describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { Random } from '@sdk/random';
import type { Station } from '@sdk/model';
import { faultFits } from '../kinds/circuit/solve';
import { withRightModels } from '../worksheet/answers';
import { loadEngineNow } from '../test/engine';
import { sheetChecks } from '../test/family-tests';
import type { Data } from '../format/lesson';
import { drawValues } from './draw-values';
import './forms';
import type { Locales } from './locales';
import { sheetOf } from './sheet';

loadEngineNow();

const H = ['h', 'h', 'h'];

const BATTERY: Data = {
  id: 'battery',
  family: 'B6',
  tables: { fuses: { units: { value: 'A' }, rows: { f05: { value: 0.5 }, f063: { value: 0.63 }, f08: { value: 0.8 }, f1: { value: 1 }, f125: { value: 1.25 }, f16: { value: 1.6 }, f2: { value: 2 }, f25: { value: 2.5 }, f315: { value: 3.15 }, f4: { value: 4 } } } },
  values: {
    u0: { is: 12, unit: 'V', symbol: 'U_0' },
    ri: { is: 0.5, unit: 'Ω', symbol: 'R_i' },
    r: { draw: '4..10', unit: 'Ω', symbol: 'R' },
    r2: { is: 10, unit: 'Ω', symbol: 'R_2' },
    i: { is: 'u0 * r2 / (ri * (r + r2) + r * r2)', unit: 'A', symbol: 'I' },
    broken: { pick: ['R', 'R2'] },
    ud: { is: '2 * u0 * ri / (ri + r * r2 / (r + r2)) - u0', unit: 'V', symbol: 'U_D' },
  },
  pictures: {
    opened: { open: ['R', 'R2'] },
    // A circuit of its own: the battery on a lamp alone, with a meter's input across it.
    lamp: { circuit: { loop: [{ id: 'Uq', kind: 'voltageSource', u: 'u0' }, { id: 'Ri', kind: 'resistor', r: 'ri' }, { parallel: [{ id: 'R', kind: 'resistor', r: 'r' }, { id: 'RM', kind: 'resistor', r: 1e6 }] }] } },
  },
  circuit: {
    loop: [
      { id: 'Uq', kind: 'voltageSource', u: 'u0' },
      { id: 'Ri', kind: 'resistor', r: 'ri' },
      { parallel: [{ id: 'R', kind: 'resistor', r: 'r' }, { id: 'R2', kind: 'resistor', r: 'r2' }] },
    ],
    frames: [{ id: 'battery', parts: ['Uq', 'Ri'], box: true, terminals: ['A', 'B'] }],
  },
  text: 'text',
  parts: [
    {
      title: 'part',
      stations: [
        { given: { values: ['u0', 'ri', 'r', 'r2'], decoys: ['I', 'P'] } },
        { asked: ['i', { of: 'u0', names: ['U_q'] }] },
        { model: { id: 'model', frame: 'battery', options: [{ id: 'real', right: true }, { id: 'ideal', swap: { Ri: 'wire' } }, { id: 'current', swap: { Uq: 'currentSource' } }], turn: 3, hints: H } },
        { arrows: { id: 'arrows', currents: true, voltages: true, spans: ['A-B'], hints: H } },
        { arrows: { id: 'drawn', currents: true, voltages: true, given: ['Ri', 'R2'], hints: H } },
        { tendency: { id: 'without', change: { broken: 'remove' }, ask: ['Uq.current'], hints: H } },
        { fault: { id: 'fault', part: 'broken', readings: ['Uq.current', 'R2.voltage'], hints: H } },
        { tendency: { id: 'tendency', change: { 'R2.r': 'r2 * 2' }, ask: ['Uq.voltage', 'R2.current'], symbols: { 'Uq.voltage': 'U_q' }, hints: H } },
        { build: { id: 'build', remove: ['R2'], palette: ['resistor', 'wire'], requirements: [{ part: 'R', quantity: 'current', min: 0.5, max: 5 }], hints: H, instead: { choice: { options: [{ id: 'closed', right: true, picture: 'circuit' }, { id: 'opened', picture: 'opened' }], hints: H } } } },
        { build: { id: 'lamp', circuit: 'lamp', remove: ['R'], palette: ['resistor', 'wire'], requirements: [{ part: 'RM', quantity: 'voltage', min: 1 }], hints: H, instead: { choice: { id: 'build', options: [{ id: 'closed', right: true, picture: 'lamp' }, { id: 'opened', picture: 'opened' }], hints: H } } } },
        { component: { id: 'fuse', catalogue: [{ when: 'u0 > 100', table: 'nothing' }, { table: 'fuses' }], need: 'i', hints: H } },
        { explore: { id: 'explore', of: 'i', part: 'R', slider: { part: 'R', field: 'r', range: '1..20', symbol: 'R' }, at: 'r', formula: 'u0 * r2 / (ri * (r + r2) + r * r2)', hints: H } },
        { explore: { id: 'difference', of: 'ud', part: 'Ri', minus: 'R', slider: { part: 'R', field: 'r', range: '1..20' }, at: 'r', formula: '2 * u0 * ri / (ri + r * r2 / (r + r2)) - u0', hints: H } },
        { explore: { id: 'reach', of: 'i', part: 'R', slider: { part: 'R', field: 'r', min: 1, max: 'r2 * 2', step: 'r2 / 10', template: '\\frac{{r2} \\cdot {x}}{10}' }, asks: 'i', formula: 'u0 * r2 / (ri * (r + r2) + r * r2)', hints: H } },
      ],
    },
  ],
  further: [{ tendency: { id: 'further-tendency', change: { 'R2.r': 'r2 * 2' }, ask: ['Uq.voltage'], hints: H } }],
};

const THEVENIN: Data = {
  id: 'thevenin',
  family: 'B20',
  values: { u: { draw: '6..12', unit: 'V', symbol: 'U' }, r1: { is: 100, unit: 'Ω', symbol: 'R_1' }, r2: { is: 220, unit: 'Ω', symbol: 'R_2' }, rl: { is: 47, unit: 'Ω', symbol: 'R_L' }, u0: { is: 'u * r2 / (r1 + r2)', unit: 'V', symbol: 'U_0' }, u0b: { is: 'u0', unit: 'V', symbol: "U_{0}'" } },
  circuit: { thevenin: { sources: [{ id: 'U', kind: 'voltageSource', u: 'u' }], above: [{ id: 'R1', kind: 'resistor', r: 'r1' }], middle: { id: 'R2', kind: 'resistor', r: 'r2' }, load: { id: 'RL', kind: 'resistor', r: 'rl' } } },
  text: 'text',
  parts: [
    {
      title: 'part',
      stations: [
        { given: ['u', 'r1', 'r2', 'rl'] },
        { asked: [] },
        { 'equivalent-source': { id: 'u0', quantity: 'voltage', between: ['A', 'B'], hints: H } },
        { 'equivalent-source': { id: 'ri', quantity: 'resistance', hints: H } },
        { 'equivalent-source': { id: 'ik', quantity: 'current', hints: H } },
        { 'equivalent-source': { id: 'formula', quantity: 'voltage', of: 'u0', formula: 'u * r2 / (r1 + r2)', hints: ['h', 'h', 'formula'] } },
        { 'equivalent-source': { id: 'share', quantity: 'voltage', change: { 'R1.r': 'r1 * 2' }, of: 'u0', formula: 'u * r2 / (2 * r1 + r2)', hints: H } },
        { equation: { id: 'law', expected: ['U_{0} = U \\cdot \\frac{R_{2}}{R_{1} + R_{2}}'], hints: ['h', { text: 'h', card: { by: 'r1', '100': 'ohm', else: 'thevenin' } }, 'h'] } },
      ],
    },
  ],
};

const texts = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, { title: `T ${id}`, question: `Q ${id}?` }]));
const EN = {
  battery: { title: 'Battery', text: 'A battery of {u0} with {ri} on {r} and {r2}.',  part: 'Part', h: 'Hint', ...texts(['further-tendency', 'without', 'drawn', 'arrows', 'model', 'fault', 'fuse', 'explore', 'reach', 'lamp', 'difference']), build: { title: 'Build', question: 'Build it.', option: { closed: 'Closed', opened: 'Opened' }, why: { opened: 'It is open.' } }, tendency: { question: 'What changes?' }, model: { title: 'Model', question: 'Which?', option: { real: 'Real', ideal: 'Ideal', current: 'Current source' } } },
  thevenin: { title: 'Thévenin', text: 'At {u}, with {r1}, {r2} and {rl}.', part: 'Part', h: 'Hint', u0: { question: 'The open-circuit voltage?' }, ri: { question: 'Its resistance?' }, ik: { question: 'The short-circuit current?' }, formula: { question: 'The open-circuit voltage, by its formula?' }, share: { question: 'With R1 twice as large?' }, law: { title: 'The law', question: 'The formula for U_0?' } },
};
// The checks read both languages: the same texts in each.
const LOCALES: Locales = { languages: ['en', 'de'], fallback: 'en', files: { en: EN, de: EN } };

const drawnOf = (lesson: Data, seed: string) => drawValues(lesson, lesson.id as string, `lessons/${lesson.id}.yaml`, 'default', new Random(seed), (lesson.tables ?? {}) as Record<string, Data>);
const sheet = (lesson: Data, seed: string) => sheetOf(drawnOf(lesson, seed), LOCALES, lesson);
const station = (stations: Station[], id: string) => stations.find((s) => s.id === id)!;

describe('station blocks', () => {
  const stations = sheet(BATTERY, '1').parts[0].stations;
  const sheetDrawn = drawnOf(BATTERY, '1');

  it('takes other symbols for a value asked where its entry names them', () => {
    expect(station(stations, 'asked').check).toMatchObject({ type: 'asked', quantities: [{ id: 'i' }, { id: 'u0', names: ['U_q'] }] });
  });

  it('makes the models of a box frame by swaps, one right', () => {
    const check = station(stations, 'model').check;
    if (check.type !== 'model') throw new Error();
    expect(check.options.map((o) => o.id).sort()).toEqual(['current', 'ideal', 'real']);
    const ideal = check.options.find((o) => o.id === 'ideal')!;
    expect(ideal.elements.filter((e) => e.id !== 'W1').map((e) => e.kind).sort()).toEqual(['voltageSource', 'wire']);
    expect(check.options.find((o) => o.id === 'current')!.elements.some((e) => e.kind === 'currentSource')).toBe(true);
    expect(check.options.filter((o) => o.right).map((o) => o.id)).toEqual(['real']);
    expect(check.options.every((o) => o.picture && o.picture.length === o.elements.length)).toBe(true);
  });

  it('offers a decoy under the key of the value with its symbol', () => {
    const check = stations[0].check;
    if (check.type !== 'assign') throw new Error();
    expect(check.symbols.filter((s) => ['I', 'P'].includes(s.symbol)).map((s) => s.id)).toEqual(['i', 'p']);
  });

  it('changes the part a value names', () => {
    const check = station(stations, 'without').check;
    const broken = sheetDrawn.values.broken as { word: string };
    expect(check).toMatchObject({ type: 'tendency', changes: [{ part: broken.word, remove: true }] });
  });

  it('makes a station further on A22, thinking further, whatever it asks', () => {
    const made = sheet(BATTERY, 'x');
    expect(made.further.map((s) => s.kind)).toEqual(['A22']);
    expect(station(made.parts[0]!.stations, 'tendency').kind).not.toBe('A22');
  });

  it('draws the current arrows of the parts listed, in random directions', () => {
    const check = station(stations, 'drawn').check;
    if (check.type !== 'arrows') throw new Error();
    expect(check.given?.map((g) => g.id)).toEqual(['Ri', 'R2']);
  });

  it('names a span between two terminals as the figure names it', () => {
    const check = station(stations, 'arrows').check;
    expect(check).toMatchObject({ type: 'arrows', spans: ['U_{\\mathrm{AB}}'] });
  });

  it('names a tendency by the symbols written, else by the part', () => {
    const check = station(stations, 'tendency').check;
    if (check.type !== 'tendency') throw new Error();
    expect(Object.fromEntries(check.quantities.map((q) => [q.id, q.symbol]))).toEqual({ 'Uq-voltage': 'U_q', 'R2-current': 'I_{2}' });
  });

  it('reads the meters with the part broken, so that the fault fits', async () => {
    const s = sheet(BATTERY, '1');
    const check = station(s.parts[0].stations, 'fault').check;
    if (check.type !== 'fault') throw new Error();
    expect(check.readings.map((r) => `${r.part}.${r.quantity}`)).toEqual(['Uq.current', 'R2.voltage']);
    expect(await faultFits(check.part, check.readings, withRightModels(s))).toBe(true);
  });

  it('gives the build its start without the parts removed and wires, and requirements its example meets', async () => {
    const check = station(stations, 'build').check;
    if (check.type !== 'build') throw new Error();
    expect(check.start.map((e) => e.id).sort()).toEqual(['R', 'Ri', 'Uq']);
    expect(check.requirements[0]).toMatchObject({ part: 'R', quantity: 'current', min: '0.5A', max: '5A' });
    const solved = await api.solveKirchhoff(toKirchhoffRequest(check.example));
    expect(solved.error).toBeFalsy();
  });

  it('builds into a picture with a circuit of its own', async () => {
    const check = station(stations, 'lamp').check;
    if (check.type !== 'build') throw new Error();
    expect(check.start.map((e) => e.id).sort()).toEqual(['RM', 'Ri', 'Uq']);
    expect(check.example.some((e) => e.id === 'R2')).toBe(false);
    const solved = await api.solveKirchhoff(toKirchhoffRequest(check.example));
    expect(solved.error).toBeFalsy();
  });

  it('offers the ratings of the catalogue that holds around the least that does', () => {
    const check = station(stations, 'fuse').check;
    if (check.type !== 'component') throw new Error();
    expect(check.options.length).toBe(5);
    expect(check.best).toBe('smallest');
    const right = check.options.filter((o) => o.value >= check.min!).sort((p, q) => p.value - q.value)[0];
    expect(right.value).toBeGreaterThanOrEqual(check.min!);
    expect(check.why.low.en).toBeTruthy();
    // Labelled as a text writes a value: with its unit, the decimal comma in German.
    expect(check.options.every((o) => o.label.de?.includes('\\,\\mathrm{'))).toBe(true);
  });

  it('explores a slider with the plot of the quantity over it, asked at a value', async () => {
    const s = station(stations, 'explore');
    expect(s.kind).toBe('A19');
    expect(s.slider).toMatchObject({ part: 'R', field: 'r', min: 1, max: 20, step: 1 });
    expect(s.plot!.y.max).toBeGreaterThanOrEqual(120 / 15.5);
    // The plot is the current through R: at R = 10 Ω, 12 V · 10 Ω / (0.5 Ω · 20 Ω + 100 Ω²).
    const at = await api.evaluate(s.plot!.latex.replace(/x/g, '10'));
    expect(Number(at.value)).toBeCloseTo(120 / 110, 6);
    expect(s.check).toMatchObject({ type: 'value', tolerance: 0.04 });
  });

  it('plots a quantity less another part’s', async () => {
    const s = station(stations, 'difference');
    // U_Ri − U_R at R = 10 Ω: R ∥ R2 = 5 Ω, I = 12 V / 5.5 Ω; U_Ri − (12 V − U_Ri).
    const at = await api.evaluate(s.plot!.latex.replace(/x/g, '10'));
    const uRi = (12 / 5.5) * 0.5;
    expect(Number(at.value)).toBeCloseTo(2 * uRi - 12, 6);
  });

  it('takes a slider’s bounds from the values, a template with them, and may ask another value', () => {
    const s = station(stations, 'reach');
    expect(s.slider).toMatchObject({ min: 1, max: 20, step: 1 });
    expect(s.slider!.template).toMatch(/^\\frac\{10\\Omega \\cdot \{x\}\}\{10\}$/);
    expect(s.check).toMatchObject({ type: 'value', tolerance: 0.04 });
    expect(s.check).not.toHaveProperty('part');
  });

  it('finds the equivalent source between the load’s terminals', () => {
    const stations = sheet(THEVENIN, '1').parts[0].stations;
    const [u0, ri, ik] = ['u0', 'ri', 'ik'].map((id) => station(stations, id));
    for (const s of [u0, ri, ik]) {
      expect(s.check).toMatchObject({ type: 'value', network: expect.arrayContaining(['R1', 'R2', 'U']) });
      expect((s.check as { network: string[] }).network).not.toContain('RL');
    }
    expect(u0.check).toMatchObject({ source: 'voltage' });
    expect(ri.title.en).toContain('R_i');
  });

  it('works an equivalent source out by its formula where it has one, as a value station does', () => {
    const s = station(sheet(THEVENIN, '1').parts[0].stations, 'formula');
    expect(s.check).toMatchObject({ type: 'value', source: 'voltage' });
    expect(s.working!.map((w) => w.quantity)).toEqual(['u0']);
    expect(s.hints[2].text.en).toContain('\\frac');
  });

  it('changes the circuit first where an equivalent source says so', () => {
    const s = station(sheet(THEVENIN, '1').parts[0].stations, 'share');
    expect(s.check).toMatchObject({ source: 'voltage', changes: [{ part: 'R1' }] });
  });

  it('works out an equation checked against a formula by writing that formula', () => {
    const s = station(sheet(THEVENIN, '1').parts[0].stations, 'law');
    expect(s.working).toEqual([{ line: 'U_{0} = U \\cdot \\frac{R_{2}}{R_{1} + R_{2}}' }]);
    const values = Object.keys((s.check as { values: Record<string, string> }).values);
    expect(values).toContain('U_0');
    expect(values).not.toContain("U_{0}'");
    expect(s.hints[1].card).toBe('ohm');
  });
});

describe('battery sheets', () => {
  for (const seed of ['1', '2', '3']) describe(`?seed=${seed}`, () => sheetChecks(sheet(BATTERY, seed)));
});

describe('thevenin sheets', () => {
  for (const seed of ['1', '2']) describe(`?seed=${seed}`, () => sheetChecks(sheet(THEVENIN, seed)));
});
