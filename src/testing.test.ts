import { describe, expect, it } from 'vitest';
import { loadProgress, saveProgress, EMPTY_PROGRESS } from './progress';
import { Random } from './generate/random';
import { resetSheets, solvedState, wrongState } from './testing';
import { drawStation, type DrawnCircuit } from './worksheet/draw';
import { withRightModels } from './worksheet/answers';
import { FRESH } from './worksheet/state';
import { LINE } from './worksheets/line';

const local = (text: { en: string }) => text.en;

describe('test tools', () => {
  it('solves A27 with the sheet\'s own circuit and frames, its parts paired with themselves', () => {
    const worksheet = LINE.make(new Random('t'), 'cable');
    const state = solvedState(drawStation(worksheet), worksheet, FRESH, local);
    expect(state.solved).toBe(true);
    expect(state.verdict).toEqual({ kind: 'right', names: {}, parts: {}, points: {} });
    const drawn = state.answer as DrawnCircuit;
    expect(drawn.elements).toEqual(withRightModels(worksheet));
    expect(drawn.frames.map((f) => f.label)).toEqual(worksheet.frames.map((f) => f.label.en));
  });

  it('enters a wrong value as a try, and leaves the station open', () => {
    expect(wrongState(FRESH, '1.2\\cdot 5\\,\\Omega')).toMatchObject({ tries: 1, solved: false, answer: '1.2\\cdot 5\\,\\Omega', verdict: { kind: 'wrong' } });
  });

  it('forgets only the worksheets reset', () => {
    saveProgress({ ...EMPTY_PROGRESS, sheets: { a: {}, b: {} } as never });
    resetSheets(['a']);
    expect(Object.keys(loadProgress().sheets)).toEqual(['b']);
  });
});
