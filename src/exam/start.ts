import { ends, type EditorElement } from '@quantus/circuit/model';
import { text } from '@sdk/text';
import { onPath, wirePoints } from '@quantus/schematic/geometry';
import { circuitOf } from '../figures/circuit/figure';
import { DRAW_ID, drawStation, frameLabel, type DrawnCircuit } from '../worksheet/draw';
import type { WorksheetFrame } from '../worksheet/model';
import type { StationState } from '../worksheet/state';
import type { Exam } from '@sdk/exam';

/**
 * The drawing part `index` of `exam` starts with, where it goes on with the circuit of an earlier
 * part (`startsFrom`): that part's drawing as the learner left it, else its right circuit once its
 * solution was seen, else what that part itself started from; of it only what this part still has
 * (`carriedOver`). `states` are the station states of each part, by index; labels are written in
 * `language`. Null when there is nothing to start from.
 */
export function startDrawing(exam: Exam, index: number, states: (Record<string, StationState> | undefined)[], language: string): DrawnCircuit | null {
  const from = exam.parts[index]?.startsFrom;
  // Only a circuit is drawn, and only from an earlier circuit.
  if (from === undefined || !circuitOf(exam.parts[index].worksheet) || !circuitOf(exam.parts[from].worksheet)) return null;
  const earlier = earlierDrawing(exam, from, states, language);
  if (!earlier) return null;
  const { check } = drawStation(exam.parts[index].worksheet);
  const kept = check.type === 'draw' ? carriedOver(earlier, check.frames) : earlier;
  return kept.elements.length ? kept : null;
}

/** The drawing of part `from`: the learner's, its right circuit once its solution was seen, else what it started from. */
function earlierDrawing(exam: Exam, from: number, states: (Record<string, StationState> | undefined)[], language: string): DrawnCircuit | null {
  const state = states[from]?.[DRAW_ID];
  const drawn = state?.answer as DrawnCircuit | null | undefined;
  if (drawn?.elements.length) return drawn;
  if (state?.solutionShown) {
    const { check } = drawStation(exam.parts[from].worksheet);
    if (check.type !== 'draw') return null;
    return { elements: check.circuit, frames: check.frames.map((f) => ({ ...f, label: text(f.label, language) })) };
  }
  return startDrawing(exam, from, states, language);
}

/**
 * What of an earlier drawing a part goes on with: the frames it has too (by label, in any
 * language) with the parts in them, and the wires between those; a wire left with an end at
 * nothing goes, and so on until every wire left joins something at both ends.
 */
export function carriedOver(drawn: DrawnCircuit, frames: WorksheetFrame[]): DrawnCircuit {
  const labels = new Set(frames.flatMap((f) => Object.values(f.label).map(frameLabel)));
  const kept = drawn.frames.filter((f) => labels.has(frameLabel(f.label)));
  const members = new Set(kept.flatMap((f) => f.members));
  const parts = drawn.elements.filter((e) => e.kind !== 'wire' && members.has(e.id));
  let wires = drawn.elements.filter((e) => e.kind === 'wire');
  const terminals = parts.flatMap(ends);
  const joined = (wire: EditorElement, others: EditorElement[]) =>
    ends(wire).every(
      (p) => terminals.some((t) => t.x === p.x && t.y === p.y) || others.some((other) => other !== wire && onPath(wirePoints(other), p)),
    );
  for (;;) {
    const left = wires.filter((wire) => joined(wire, wires));
    if (left.length === wires.length) break;
    wires = left;
  }
  // In the drawing's order.
  const keep = new Set([...parts, ...wires]);
  return { elements: drawn.elements.filter((e) => keep.has(e)), frames: kept };
}
