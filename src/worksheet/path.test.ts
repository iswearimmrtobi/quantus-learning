import { describe, expect, it } from 'vitest';
import { EMPTY_PROGRESS, recordSheet, subjectProgress, type Progress, type Shown } from '../progress';
import { ELECTRICAL } from '../../content/electrical/subject';
import { learningPath } from './path';
import { FRESH, type StationState } from './state';

const lessons = [
  { id: 'ohm', family: 'B1' },
  { id: 'series', family: 'B4' },
  { id: 'parallel', family: 'B5' },
  { id: 'mixed-networks', family: 'B7' },
];
const shown: Shown[] = [
  { id: 'a', kind: 'A10' },
  { id: 'b', kind: 'A7' },
];
const solved: StationState = { ...FRESH, solved: true };
const shownSolution: StationState = { ...FRESH, solutionShown: true };

/** `progress` with a worksheet of `lesson` worked on at `time`. */
const work = (progress: Progress, lesson: string, time: number, states: Record<string, StationState>) =>
  recordSheet(progress, `${lesson}|${time}`, { subject: 'electrical', lesson, family: '', seed: String(time), given: null, states, checks: { checked: 0, right: 0 }, started: time }, shown, time);

describe('learning path', () => {
  it('starts with the first family', () => {
    expect(learningPath(EMPTY_PROGRESS, lessons, ELECTRICAL.buildsOn)).toEqual([{ kind: 'next', lesson: 'ohm' }]);
  });

  it('takes up the worksheet left unfinished, not offering its family again', () => {
    const progress = work(EMPTY_PROGRESS, 'ohm', 1, { a: solved });
    expect(learningPath(subjectProgress(progress, 'electrical'), lessons, ELECTRICAL.buildsOn)).toEqual([{ kind: 'continue', lesson: 'ohm', seed: '1', given: null, done: 1, total: 2 }]);
  });

  it('goes on to the next family offered once one is done', () => {
    let progress = work(EMPTY_PROGRESS, 'ohm', 1, { a: solved, b: solved });
    expect(learningPath(subjectProgress(progress, 'electrical'), lessons, ELECTRICAL.buildsOn)).toEqual([{ kind: 'next', lesson: 'series' }]);
    progress = work(progress, 'series', 2, { a: solved, b: solved });
    expect(learningPath(subjectProgress(progress, 'electrical'), lessons, ELECTRICAL.buildsOn)).toEqual([{ kind: 'next', lesson: 'parallel' }]);
    progress = work(progress, 'parallel', 3, { a: solved, b: solved });
    expect(learningPath(subjectProgress(progress, 'electrical'), lessons, ELECTRICAL.buildsOn)).toEqual([{ kind: 'next', lesson: 'mixed-networks' }]);
  });

  it('brings a family with stations missed back later, not at once', () => {
    let progress = work(EMPTY_PROGRESS, 'ohm', 1, { a: solved, b: shownSolution });
    expect(learningPath(subjectProgress(progress, 'electrical'), lessons, ELECTRICAL.buildsOn)).toEqual([{ kind: 'next', lesson: 'series' }]);
    progress = work(progress, 'series', 2, { a: solved });
    expect(learningPath(subjectProgress(progress, 'electrical'), lessons, ELECTRICAL.buildsOn)).toContainEqual({ kind: 'repeat', lesson: 'ohm', missed: ['A7'] });
    // Repeated without a miss, it is done with.
    progress = work(progress, 'ohm', 3, { a: solved, b: solved });
    progress = work(progress, 'series', 4, { a: solved });
    expect(learningPath(subjectProgress(progress, 'electrical'), lessons, ELECTRICAL.buildsOn).filter((step) => step.kind === 'repeat')).toEqual([]);
  });

  it('leaves out lessons that no longer exist', () => {
    const progress = work(EMPTY_PROGRESS, 'gone', 1, { a: solved });
    expect(learningPath(subjectProgress(progress, 'electrical'), lessons, ELECTRICAL.buildsOn)).toEqual([{ kind: 'next', lesson: 'ohm' }]);
  });
});
