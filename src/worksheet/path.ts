import { finished, type Progress, type SheetProgress } from '../progress';
import { familiesDone, waitsFor, type Lesson } from './families';
import type { StationKind } from './model';

/**
 * A step of the learning path: a worksheet to take up again, the next family offered, or one to
 * repeat because stations were missed on it.
 */
export type Step =
  | { kind: 'continue'; lesson: string; seed: string; given: string | null; done: number; total: number }
  | { kind: 'next'; lesson: string }
  | { kind: 'repeat'; lesson: string; missed: StationKind[] };

/** Worksheets to repeat shown at most. */
export const REPEATS = 2;

/**
 * What the learner does next: the worksheet last worked on if it is not finished, the first
 * family in the catalogue's order that is offered and not done, and the families whose last
 * worksheet had stations missed. A family missed comes back later: once another worksheet was
 * worked on since, not at once.
 */
export function learningPath(progress: Progress, lessons: Lesson[], buildsOn: Record<string, string[]>): Step[] {
  const known = new Set(lessons.map((lesson) => lesson.id));
  const sheets = Object.values(progress.sheets)
    .filter((sheet) => known.has(sheet.lesson))
    .sort((a, b) => b.updated - a.updated);
  const steps: Step[] = [];

  const last: SheetProgress | undefined = sheets[0];
  if (last && !finished(last)) steps.push({ kind: 'continue', lesson: last.lesson, seed: last.seed, given: last.given, done: last.done, total: last.total });

  const done = familiesDone(progress, lessons);
  const next = lessons.find((lesson) => !done.has(lesson.family) && !waitsFor(lesson.family, done, lessons, buildsOn).length && lesson.id !== last?.lesson);
  if (next) steps.push({ kind: 'next', lesson: next.id });

  const repeats = lessons
    .flatMap((lesson) => {
      const record = progress.lessons[lesson.id];
      if (!record?.missed.length || lesson.id === last?.lesson) return [];
      const since = sheets.some((sheet) => sheet.lesson !== lesson.id && sheet.updated > record.last);
      return since ? [{ kind: 'repeat' as const, lesson: lesson.id, missed: record.missed, last: record.last }] : [];
    })
    // The longest ago first.
    .sort((a, b) => a.last - b.last)
    .slice(0, REPEATS)
    .map(({ kind, lesson, missed }) => ({ kind, lesson, missed }));
  return [...steps, ...repeats];
}
