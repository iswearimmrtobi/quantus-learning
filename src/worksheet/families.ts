import { lessonDone, type Progress } from '../progress';

/**
 * The task families each family builds on (design/exercise-types.md § D), only the nearest:
 * what those build on is implied. A family is offered, not forced, once those are done; one not
 * named here builds on none.
 */
export const BUILDS_ON: Record<string, string[]> = {
  B1: ['B0'],
  B2: ['B1'],
  B3: ['B4'],
  B4: ['B1'],
  B5: ['B4'],
  B6: ['B5'],
  B7: ['B5'],
  B8: ['B5'],
  B9: ['B7'],
  B10: ['B7', 'B6'],
  B11: ['B8'],
  B12: ['B10'],
  B13: ['B1'],
  B14: ['B1'],
  B15: ['B13', 'B14'],
  B16: ['B15'],
  B17: ['B4'],
  B18: ['B17'],
  B19: ['B21'],
  B20: ['B19'],
  B22: ['B5', 'B3'],
};

/** A lesson as far as the path is concerned: its id and its task family. */
export interface Lesson {
  id: string;
  family: string;
}

/** The families done: with a worksheet finished, or marked done by hand. */
export function familiesDone(progress: Progress, lessons: Lesson[]): Set<string> {
  return new Set(lessons.filter((lesson) => lessonDone(progress.lessons[lesson.id])).map((lesson) => lesson.family));
}

/**
 * The families `family` still waits for: the ones it builds on that are not done. One that has
 * no lesson yet cannot be done, so it holds nothing up.
 */
export function waitsFor(family: string, done: Set<string>, lessons: Lesson[]): string[] {
  const exist = new Set(lessons.map((lesson) => lesson.family));
  return (BUILDS_ON[family] ?? []).filter((before) => exist.has(before) && !done.has(before));
}

/**
 * The families an exam still waits for: those its parts come from that are not done. An exam is
 * unlocked once there are none (a teacher's link opens it at once).
 */
export function examWaitsFor(families: string[], done: Set<string>, lessons: Lesson[]): string[] {
  const exist = new Set(lessons.map((lesson) => lesson.family));
  return families.filter((family) => exist.has(family) && !done.has(family));
}

/**
 * The lesson to go on with after `current`: the first one after it in `lessons` not done yet,
 * else the first not done anywhere; null once every lesson is done.
 */
export function nextLesson<L extends Lesson>(current: string, lessons: L[], progress: Progress): L | null {
  const open = (lesson: L) => lesson.id !== current && !lessonDone(progress.lessons[lesson.id]);
  const at = lessons.findIndex((lesson) => lesson.id === current);
  return lessons.slice(at + 1).find(open) ?? lessons.find(open) ?? null;
}
