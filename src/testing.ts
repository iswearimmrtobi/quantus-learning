import { useSyncExternalStore } from 'react';
import { loadProgress, saveProgress } from './progress';
import { withRightModels } from './worksheet/answers';
import { DRAW_ID, referenceFrames, type DrawnCircuit } from './worksheet/draw';
import type { Answer, Station, Verdict, Worksheet } from './worksheet/model';
import { FRESH, type StationState } from './worksheet/state';
import type { Localized } from './texts';

/**
 * Tools for trying the app out while it is built: solve a station or a whole part at once, enter a
 * wrong value for a later exam part to carry, start a worksheet or an exam afresh with the same
 * values. The pages offer them in debug mode (a setting, on by default in the dev server).
 */

let revision = 0;
const listeners = new Set<() => void>();

/** Goes up with every reset: worksheets keyed by it start afresh. */
export function useTestRevision(): number {
  return useSyncExternalStore(
    (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    () => revision,
  );
}

/** The progress of the worksheets under `keys` forgotten, and the pages showing them started afresh. */
export function resetSheets(keys: string[]) {
  const progress = loadProgress();
  saveProgress({ ...progress, sheets: Object.fromEntries(Object.entries(progress.sheets).filter(([key]) => !keys.includes(key))) });
  revision++;
  listeners.forEach((listener) => listener());
}

/**
 * A station as if the learner had answered it right the first time: with `answer` (`rightAnswer`)
 * and the verdict its check gave, where there is one. A27 gets the sheet's own circuit and frames
 * as the drawing, its parts paired with themselves.
 */
export function solvedState(
  station: Station,
  worksheet: Worksheet,
  state: StationState = FRESH,
  local: (text: Localized) => string,
  right: { answer: Answer; verdict: Verdict } | null = null,
): StationState {
  let answer: Answer | null = right?.answer ?? state.answer;
  let verdict: Verdict = right?.verdict ?? { kind: 'right' };
  if (station.id === DRAW_ID) {
    const drawn: DrawnCircuit = {
      elements: withRightModels(worksheet),
      frames: referenceFrames(worksheet).map((f) => ({ id: f.id, label: local(f.label), members: f.members, terminals: f.terminals })),
    };
    answer = drawn;
    verdict = { kind: 'right', names: {}, parts: {}, points: {} };
  }
  return { ...state, answer, verdict, solved: true };
}

/** A value station answered wrong with `answer` (the right value scaled), as an exam's later part carries it. */
export const wrongState = (state: StationState = FRESH, answer: string): StationState => ({
  ...state,
  tries: state.tries + 1,
  answer,
  verdict: { kind: 'wrong' },
  solved: false,
});
