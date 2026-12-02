import { describe, expect, it } from 'vitest';
import { MOTORHOME } from '../exams/motorhome';
import { Random } from '../generate/random';
import { DRAW_ID, type DrawnCircuit } from '../worksheet/draw';
import { FRESH, type StationState } from '../worksheet/state';
import { startDrawing } from './start';

const exam = MOTORHOME.make(new Random('start'));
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

  it('starts e) with what b) started from while b) has no drawing, and empty while nothing is drawn', () => {
    expect(startDrawing(exam, 4, [drawState({ answer: mine }), drawState({})], 'de')).toEqual(mine);
    expect(startDrawing(exam, 4, [undefined, undefined], 'de')).toBeNull();
  });
});
