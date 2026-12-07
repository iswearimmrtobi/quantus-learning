import { lessonDone, type Progress } from '../progress';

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
 * The families `family` still waits for: the ones it builds on (in the subject's `buildsOn`) that
 * are not done. One that has no lesson yet cannot be done, so it holds nothing up.
 */
export function waitsFor(family: string, done: Set<string>, lessons: Lesson[], buildsOn: Record<string, string[]>): string[] {
  const exist = new Set(lessons.map((lesson) => lesson.family));
  return (buildsOn[family] ?? []).filter((before) => exist.has(before) && !done.has(before));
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
