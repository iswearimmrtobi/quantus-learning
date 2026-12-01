import { beforeAll, describe, expect, it } from 'vitest';
import type { EditorElement } from '@quantus/circuit/model';
import { checkDrawing } from '../check';
import { Random } from '../generate/random';
import { loadEngineForTests } from '../test/engine';
import { REAL_SOURCE } from '../worksheets/real-source';
import { drawStation, partSymbol, type DrawnCircuit } from './draw';
import type { Check } from './model';

beforeAll(loadEngineForTests);

const worksheet = REAL_SOURCE.make(new Random('1'), 'source');
const wanted = drawStation(worksheet).check as Check & { type: 'draw' };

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
    frames: wanted.frames.map((f) => ({ id: f.id, label: f.label.de ?? f.label.en, members: f.members.map(rename), terminals: [] })),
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

  it('wants each frame with its label and its parts', async () => {
    const drawn = copied({});
    expect(await checkDrawing(wanted, { ...drawn, frames: drawn.frames.slice(1) })).toMatchObject({ kind: 'drawing', problem: { kind: 'frameMissing' } });
    const swapped = drawn.frames.map((f) => ({ ...f, members: f.members.filter((id) => id !== 'Ri') }));
    expect(await checkDrawing(wanted, { ...drawn, frames: swapped })).toMatchObject({ kind: 'drawing', problem: { kind: 'frameMembers' } });
  });
});

describe('partSymbol', () => {
  it('writes a name as a symbol with an index', () => {
    expect(partSymbol('Ri')).toBe('R_{i}');
    expect(partSymbol('R')).toBe('R');
  });
});
