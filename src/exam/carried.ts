import { normalized } from '../check';
import type { Change } from '../worksheet/model';
import type { StationState } from '../worksheet/state';
import type { Exam } from '@sdk/exam';

/**
 * What a part's circuit takes from earlier parts while the learner's answers there are wrong: the
 * changes that put the learner's own results in, and the letters of the parts they come from.
 */
export interface Carried {
  changes: Change[];
  from: string[];
}

/** A wrong answer that is still a value of the quantity: one a later part can go on with. */
const WRONG_VALUE = new Set(['wrong', 'prefix', 'rounded', 'sign', 'swapped', 'unitAsked']);

/**
 * The learner's own earlier results that part `index` of `exam` goes on with (Folgefehler): for
 * each of its carries, the last answer of the station it comes from, where that answer was a wrong
 * value. A result right, or its solution seen, carries nothing: the part then has the task's own
 * value. `states` are the station states of each part, by index. Null when nothing is carried.
 */
export function carriedChanges(exam: Exam, index: number, states: (Record<string, StationState> | undefined)[]): Carried | null {
  const changes: Change[] = [];
  const from = new Set<string>();
  for (const carry of exam.parts[index]?.carries ?? []) {
    const state = states[carry.from]?.[carry.station];
    if (!state || state.solved || state.solutionShown || typeof state.answer !== 'string' || !state.verdict || !WRONG_VALUE.has(state.verdict.kind)) continue;
    changes.push({ part: carry.element, set: { [carry.field]: normalized(state.answer) } });
    from.add(exam.parts[carry.from].letter);
  }
  return changes.length ? { changes, from: [...from] } : null;
}
