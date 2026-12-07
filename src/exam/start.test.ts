import { makeExam } from '../worksheet/sheet';
import { describe, expect, it } from 'vitest';
import { MOTORHOME } from '../../content/electrical/exams/motorhome';
import { ends } from '@quantus/circuit/model';
import { onPath, wirePoints } from '@quantus/schematic/geometry';
import { DRAW_ID, drawStation, type DrawnCircuit } from '../worksheet/draw';
import { FRESH, type StationState } from '../worksheet/state';
import { carriedOver, startDrawing } from './start';

const exam = makeExam(MOTORHOME, 'start');
const mine: DrawnCircuit = {
  elements: [{ id: 'U1', kind: 'voltageSource', x: 0, y: 0, rotation: 0, u: '12V' }],
  frames: [{ id: 'F1', label: 'Bordbatterie', members: ['U1'], terminals: [] }],
};
const drawState = (state: Partial<StationState>) => ({ [DRAW_ID]: { ...FRESH, ...state } });

describe('a part’s drawing starts from the earlier part’s', () => {
  it('starts a) empty: it goes on from nothing', () => {
    expect(startDrawing(exam, 0, [drawState({ answer: mine })], 'de')).toBeNull();
  });

  it('starts b) with a)’s drawing as the learner left it', () => {
    expect(startDrawing(exam, 1, [drawState({ answer: mine })], 'de')).toEqual(mine);
  });

  it('starts b) with a)’s right circuit once its solution was seen, its frames named in the language', () => {
    const start = startDrawing(exam, 1, [drawState({ solutionShown: true })], 'de')!;
    expect(start.elements.map((e) => e.id)).toEqual(expect.arrayContaining(['Uq', 'Ri']));
    expect(start.frames.map((f) => f.label)).toContain('Bordbatterie');
  });

  it('takes to b) only the battery of a): the roof fan and the wires to it stay behind', () => {
    const start = startDrawing(exam, 1, [drawState({ solutionShown: true })], 'de')!;
    expect(start.frames.map((f) => f.label)).toEqual(['Bordbatterie']);
    expect(start.elements.filter((e) => e.kind !== 'wire').map((e) => e.id).sort()).toEqual(['Ri', 'Uq']);
    // What is left of the wires joins the battery's two parts, and nothing hangs loose.
    const terminals = start.elements.filter((e) => e.kind !== 'wire').flatMap(ends);
    for (const wire of start.elements.filter((e) => e.kind === 'wire'))
      for (const p of ends(wire)) expect(terminals.some((t) => t.x === p.x && t.y === p.y) || start.elements.some((o) => o !== wire && o.kind === 'wire' && onPath(wirePoints(o), p))).toBe(true);
  });

  it('takes to e) the battery, the cable and the fridge of b)', () => {
    const start = startDrawing(exam, 4, [undefined, drawState({ solutionShown: true })], 'de')!;
    const own = drawStation(exam.parts[1].worksheet).check;
    if (own.type !== 'draw') throw new Error('b) draws');
    expect(start.frames.map((f) => f.label).sort()).toEqual(own.frames.map((f) => f.label.de).sort());
    expect(start.elements.filter((e) => e.kind !== 'wire').length).toBe(own.circuit.filter((e) => e.kind !== 'wire').length);
  });

  it('takes nothing of a drawing whose frames the part has none of', () => {
    const other: DrawnCircuit = { ...mine, frames: [{ ...mine.frames[0], label: 'Dachlüfter' }] };
    expect(carriedOver(other, [{ id: 'battery', label: { en: 'Leisure battery', de: 'Bordbatterie' }, members: [], terminals: [] }]).elements).toEqual([]);
  });

  it('starts e) with what b) started from while b) has no drawing, and empty while nothing is drawn', () => {
    expect(startDrawing(exam, 4, [drawState({ answer: mine }), drawState({})], 'de')).toEqual(mine);
    expect(startDrawing(exam, 4, [undefined, undefined], 'de')).toBeNull();
  });
});
