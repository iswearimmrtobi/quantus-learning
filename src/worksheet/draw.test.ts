import { makeSheet } from './sheet';
import { text } from '@sdk/text';
import { beforeAll, describe, expect, it } from 'vitest';
import type { EditorElement } from '@quantus/circuit/model';
import { checkDrawing } from '../check';
import { loadEngineForTests } from '../test/engine';
import { REAL_SOURCE } from '../../content/electrical/real-source/generator';
import { drawnFrames, drawStation, partSymbol, type DrawnCircuit } from './draw';
import { renamedStation, renameParts } from './rename';
import type { Check, Station } from './model';

beforeAll(loadEngineForTests);

const worksheet = makeSheet(REAL_SOURCE, '1', 'source');
const wanted = drawStation(worksheet).check as Check<'draw'>;

/** The reference circuit moved elsewhere on the grid, its parts renamed by `names`, its frames labelled in German. */
function copied(names: Record<string, string>): DrawnCircuit {
  const rename = (id: string) => names[id] ?? id;
  const moved = (e: EditorElement): EditorElement => ({
    ...e,
    id: rename(e.id),
    x: e.x + 200,
    y: e.y + 100,
    ...(e.x2 !== undefined ? { x2: e.x2 + 200, y2: e.y2! + 100 } : {}),
    ...(e.bends ? { bends: e.bends.map((p) => ({ x: p.x + 200, y: p.y + 100 })) } : {}),
  });
  return {
    elements: wanted.circuit.map(moved),
    frames: wanted.frames.map((f) => ({ id: f.id, label: text(f.label, 'de'), members: f.members.map(rename), terminals: [] })),
  };
}

describe('A27 checkDrawing', () => {
  it('takes the circuit drawn elsewhere, renamed, with the learner\'s names', async () => {
    const verdict = await checkDrawing(wanted, copied({ Uq: 'U0', Ri: 'Rinnen' }));
    expect(verdict).toMatchObject({ kind: 'right', names: { Uq: 'U_{0}', Ri: 'R_{innen}' }, parts: { Uq: 'U0', Ri: 'Rinnen', RL: 'RL' } });
    expect((verdict as { warnings?: unknown }).warnings).toBeUndefined();
  });

  it('warns about a part named with a letter unusual for its kind', async () => {
    expect(await checkDrawing(wanted, copied({ Ri: 'Ux' }))).toMatchObject({ kind: 'right', warnings: [{ kind: 'partName', name: 'U_{x}' }] });
  });

  it('says what is wrong with the circuit', async () => {
    const drawn = copied({});
    const without = { ...drawn, elements: drawn.elements.filter((e) => e.id !== 'Ri') };
    expect(await checkDrawing(wanted, without)).toEqual({ kind: 'drawing', problem: { kind: 'missing', part: 'Ri', partKind: 'resistor' } });
    const other = { ...drawn, elements: drawn.elements.map((e) => (e.id === 'RL' ? { ...e, r: '1000\\Omega' } : e)) };
    expect(await checkDrawing(wanted, other)).toMatchObject({ kind: 'drawing', problem: { kind: 'value', part: 'RL' } });
  });

  it('says which field a value belongs in, and that a rating needs both its values', async () => {
    const drawn = copied({});
    const set = (id: string, fields: Partial<EditorElement>) => ({ ...drawn, elements: drawn.elements.map((e) => (e.id === id ? { ...e, r: undefined, ...fields } : e)) });
    expect(await checkDrawing(wanted, set('RL', { r: '36W' }))).toEqual({ kind: 'drawing', problem: { kind: 'field', part: 'RL', value: '36W', field: 'r', into: 'ratedP' } });
    expect(await checkDrawing(wanted, set('RL', { ratedP: '36W' }))).toEqual({ kind: 'drawing', problem: { kind: 'rating', part: 'RL', missing: 'ratedU' } });
    expect(await checkDrawing(wanted, set('RL', { r: '2A' }))).toEqual({ kind: 'drawing', problem: { kind: 'field', part: 'RL', value: '2A', field: 'r' } });
    // A plain number is taken in the field's unit, as Quantus does.
    expect(await checkDrawing(wanted, set('RL', { r: '1000' }))).toMatchObject({ kind: 'drawing', problem: { kind: 'value', part: 'RL' } });
  });

  it('wants each frame with its label and its parts', async () => {
    const drawn = copied({});
    expect(await checkDrawing(wanted, { ...drawn, frames: drawn.frames.slice(1) })).toMatchObject({ kind: 'drawing', problem: { kind: 'frameMissing' } });
    const swapped = drawn.frames.map((f) => ({ ...f, members: f.members.filter((id) => id !== 'Ri') }));
    expect(await checkDrawing(wanted, { ...drawn, frames: swapped })).toMatchObject({ kind: 'drawing', problem: { kind: 'frameMembers' } });
  });
});

describe('A27 with parts the text gives no value for', () => {
  const sheet = makeSheet(REAL_SOURCE, '1', 'terminal');
  const check = drawStation(sheet).check as Check<'draw'>;

  it('takes them drawn without a value', async () => {
    expect(sheet.figure!.open).toEqual(['Ri', 'RL']);
    const elements = check.circuit.map((e) => (sheet.figure!.open!.includes(e.id) ? { ...e, r: '' } : e));
    expect(await checkDrawing(check, { elements, frames: check.frames.map((f) => ({ id: f.id, label: f.label.de!, members: f.members, terminals: [] })) })).toMatchObject({ kind: 'right' });
  });

  it('pairs them by their frames, the inner resistance drawn on the other side of the source', async () => {
    // The load's resistor where the sheet has R_i, the battery's where it has R_L, both without a value.
    const elements = check.circuit.map((e) => (e.id === 'Ri' ? { ...e, id: 'R1', r: '' } : e.id === 'RL' ? { ...e, id: 'R2', r: '' } : e)).reverse();
    const battery = check.frames.find((f) => f.id === 'battery')!;
    const frames = [
      { id: 'a', label: battery.label.de!, members: ['Uq', 'R2'], terminals: [] },
      { id: 'b', label: check.frames.find((f) => f.id !== 'battery')!.label.de!, members: ['R1'], terminals: [] },
    ];
    expect(await checkDrawing(check, { elements, frames })).toMatchObject({ kind: 'right', parts: { Ri: 'R2', RL: 'R1', Uq: 'Uq' } });
    expect(await checkDrawing(check, { elements, frames: [{ ...frames[0], members: ['Uq', 'R1'] }, { ...frames[1], members: ['R2', 'R1'] }] })).toMatchObject({
      kind: 'drawing',
      problem: { kind: 'frameMembers' },
    });
  });
});

describe('partSymbol', () => {
  it('writes a name as a symbol with an index', () => {
    expect(partSymbol('Ri')).toBe('R_{i}');
    expect(partSymbol('R')).toBe('R');
  });
});

describe('renameParts', () => {
  const to = (id: string) => ({ R1: 'Ra', V1: 'Uq' })[id] ?? id;
  const station = (check: Check, more: Partial<Station> = {}): Station => ({
    id: 's',
    kind: 'A10',
    title: { en: '' },
    question: { en: '' },
    check,
    hints: [{ text: { en: '' } }, { text: { en: '' } }, { text: { en: '' } }],
    solution: { en: '' },
    ...more,
  });
  const renamed = (check: Check) => renamedStation(station(check), to).check;
  const change = [{ part: 'R1', set: { r: '2\\Omega' } }];

  it('renames a value check: its part, the parts changed, the source seen from, the network', () => {
    expect(renamed({ type: 'value', part: 'R1', quantity: 'current', changes: change })).toEqual({ type: 'value', part: 'Ra', quantity: 'current', changes: [{ ...change[0], part: 'Ra' }] });
    expect(renamed({ type: 'value', between: 'V1' })).toEqual({ type: 'value', between: 'Uq' });
    expect(renamed({ type: 'value', source: 'voltage', at: [{ x: 0, y: 0 }, { x: 1, y: 0 }], network: ['R1', 'R2'] })).toMatchObject({ network: ['Ra', 'R2'] });
  });

  it('renames a tendency, a table, a reduction and a fault', () => {
    expect(renamed({ type: 'tendency', changes: change, quantities: [{ id: 'I', symbol: 'I', part: 'R1', quantity: 'current' }] })).toMatchObject({ changes: [{ part: 'Ra' }], quantities: [{ part: 'Ra' }] });
    expect(renamed({ type: 'table', rows: [{ part: 'R1', symbol: 'R_1' }], quantities: ['current'] })).toMatchObject({ rows: [{ part: 'Ra' }] });
    expect(renamed({ type: 'reduce', source: 'V1' })).toEqual({ type: 'reduce', source: 'Uq' });
    expect(renamed({ type: 'fault', part: 'R1', readings: [{ part: 'V1', quantity: 'voltage', value: '1V' }] })).toMatchObject({ part: 'Ra', readings: [{ part: 'Uq' }] });
  });

  it('renames a build, the arrows given, a slider and the station in its place', () => {
    const start = [{ id: 'V1', kind: 'voltageSource', x: 0, y: 0, rotation: 0 }] as EditorElement[];
    expect(renamed({ type: 'build', start, palette: [], requirements: [{ part: 'R1', quantity: 'current', text: { en: '' } }], example: start })).toMatchObject({
      start: [{ id: 'Uq' }],
      example: [{ id: 'Uq' }],
      requirements: [{ part: 'Ra' }],
    });
    expect(renamed({ type: 'arrows', currents: true, voltages: false, system: 'consumer', given: [{ id: 'R1', forward: true }] })).toMatchObject({ given: [{ id: 'Ra' }] });
    const slider = { part: 'R1', also: ['V1'], field: 'r' as const, symbol: 'R', unit: '\\Omega', min: 0, max: 1, step: 1, start: 0 };
    const value: Check = { type: 'value', part: 'R1', quantity: 'current' };
    const moved = renamedStation(station(value, { slider, instead: station(value) }), to);
    expect(moved.slider).toMatchObject({ part: 'Ra', also: ['Uq'] });
    expect(moved.instead?.check).toMatchObject({ part: 'Ra' });
  });

  it('renames every station of a worksheet, Weiterdenken too', () => {
    const sheet = renameParts(worksheet, { RL: 'Rlast' });
    const all = [...sheet.parts.flatMap((p) => p.stations), ...sheet.further];
    expect(JSON.stringify(all.map((s) => s.check))).not.toMatch(/"part":"RL"/);
    expect(JSON.stringify(all.map((s) => s.check))).toMatch(/"part":"Rlast"/);
  });
});

describe('drawnFrames', () => {
  it('puts the learner\'s frames in place of the sheet\'s, by their label', () => {
    const drawn = copied({ Ri: 'Rinnen' });
    const frames = drawnFrames(wanted.frames, drawn.frames);
    expect(frames.map((f) => f.id)).toEqual(wanted.frames.map((f) => f.id));
    expect(frames.flatMap((f) => f.members)).toContain('Rinnen');
    expect(frames[0].label).toEqual(wanted.frames[0].label);
  });
});
