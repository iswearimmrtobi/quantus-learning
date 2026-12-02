import { DRAW_ID, drawStation, type DrawnCircuit } from '../worksheet/draw';
import type { StationState } from '../worksheet/state';
import type { Exam } from './model';

/**
 * The drawing part `index` of `exam` starts with, where it goes on with the circuit of an earlier
 * part (`startsFrom`): that part's drawing as the learner left it, else its right circuit once its
 * solution was seen, else what that part itself started from. `states` are the station states of
 * each part, by index; labels are written in `language`. Null when there is nothing to start from.
 */
export function startDrawing(exam: Exam, index: number, states: (Record<string, StationState> | undefined)[], language: string): DrawnCircuit | null {
  const from = exam.parts[index]?.startsFrom;
  if (from === undefined) return null;
  const state = states[from]?.[DRAW_ID];
  const drawn = state?.answer as DrawnCircuit | null | undefined;
  if (drawn?.elements.length) return drawn;
  if (state?.solutionShown) {
    const { check } = drawStation(exam.parts[from].worksheet);
    if (check.type !== 'draw') return null;
    return { elements: check.circuit, frames: check.frames.map((f) => ({ ...f, label: f.label[language] ?? f.label.en })) };
  }
  return startDrawing(exam, from, states, language);
}
