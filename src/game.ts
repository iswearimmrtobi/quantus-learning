import { cleanOf, type LessonProgress, type Progress } from './progress';
import type { Localized } from './texts';
import type { Lesson } from './worksheet/families';

/**
 * The game parts of the start page, all read from the progress kept anyway: nothing of its own is
 * stored, so they come and go with the setting and with a progress file.
 */

/** Worksheets with no station missed for the third star. */
export const CLEAN_FOR_THREE = 3;

/**
 * A lesson's stars: one for a worksheet finished, two for one with no station missed, three for
 * `CLEAN_FOR_THREE` with none missed. Marking a lesson done by hand earns none.
 */
export function stars(lesson: LessonProgress | undefined): 0 | 1 | 2 | 3 {
  if (!lesson?.finished) return 0;
  const clean = cleanOf(lesson);
  return clean >= CLEAN_FOR_THREE ? 3 : clean > 0 ? 2 : 1;
}

/** Points for a worksheet finished, one of the Einführung, and on top for one with nothing missed. */
export const POINTS = { sheet: 100, introduction: 50, clean: 50 };

/** Lessons of the Einführung: their ids start so. */
const isIntroduction = (lesson: string) => lesson.startsWith('intro-');

/** The points earned: for every worksheet finished, and more for those with nothing missed. */
export function points(progress: Progress): number {
  return Object.entries(progress.lessons).reduce(
    (sum, [id, lesson]) => sum + lesson.finished * (isIntroduction(id) ? POINTS.introduction : POINTS.sheet) + cleanOf(lesson) * POINTS.clean,
    0,
  );
}

/** The points a level starts at: each level needs `LEVEL_STEP` more than the one before. */
export const LEVEL_STEP = 250;
const levelStart = (level: number) => (LEVEL_STEP * (level - 1) * level) / 2;

/** The level `points` reach, from 1, with the points it starts at and the next one starts at. */
export function levelOf(points: number): { level: number; from: number; to: number } {
  let level = 1;
  while (levelStart(level + 1) <= points) level++;
  return { level, from: levelStart(level), to: levelStart(level + 1) };
}

/** The badges of every subject; their texts are `badge.<id>` and `badge.<id>.how`. */
export type BadgeId = 'first' | 'introduction' | 'clean' | 'threeStars' | 'ten' | 'half' | 'all';

/** A badge: earned for a milestone, read from the progress. */
export type Badge = {
  /** A short sign for it, in place of a picture. */
  sign: string;
  earned: boolean;
} & ({ id: BadgeId } | { id: string; title: Localized; how: Localized });

/** A subject's own badge: earned when its families are done (those that have a lesson). */
export interface Milestone {
  id: string;
  sign: string;
  title: Localized;
  how: Localized;
  families: string[];
}

/** What badges are read from: the progress, and the subject's lessons and milestones. */
interface BadgeContext {
  progress: Progress;
  introduction: Lesson[];
  worksheets: Lesson[];
  milestones: Milestone[];
}

/** The badges of every subject, in the order they are shown, before the subject's own; texts under `badge.<id>`. */
const BADGES: { id: BadgeId; sign: string; earned(context: BadgeContext, done: Set<string>): boolean }[] = [
  { id: 'first', sign: '1', earned: ({ progress }) => Object.values(progress.lessons).some((l) => l.finished > 0) },
  {
    id: 'introduction',
    sign: 'T',
    earned: ({ progress, introduction }) => introduction.length > 0 && introduction.every((l) => (progress.lessons[l.id]?.finished ?? 0) > 0),
  },
  { id: 'clean', sign: '✓', earned: ({ progress }) => Object.values(progress.lessons).some((l) => cleanOf(l) > 0) },
  { id: 'threeStars', sign: '★', earned: ({ progress }) => Object.values(progress.lessons).some((l) => stars(l) === 3) },
  { id: 'ten', sign: '10', earned: ({ progress }) => Object.values(progress.lessons).reduce((sum, l) => sum + l.finished, 0) >= 10 },
  { id: 'half', sign: '½', earned: ({ worksheets }, done) => worksheets.length > 0 && done.size * 2 >= worksheets.length },
  { id: 'all', sign: '∀', earned: ({ worksheets }, done) => worksheets.length > 0 && done.size >= worksheets.length },
];

/**
 * Every badge, earned or not. Topics count as done only by a worksheet finished: marking them by
 * hand earns no badge.
 */
export function badges(context: BadgeContext): Badge[] {
  const done = new Set(context.worksheets.filter((w) => (context.progress.lessons[w.id]?.finished ?? 0) > 0).map((w) => w.family));
  const own = context.milestones.map(({ id, sign, title, how, families }) => {
    // A family not built yet holds nothing up.
    const exist = families.filter((family) => context.worksheets.some((w) => w.family === family));
    return { id, sign, title, how, earned: exist.length > 0 && exist.every((family) => done.has(family)) };
  });
  return [...BADGES.map(({ id, sign, earned }) => ({ id, sign, earned: earned(context, done) })), ...own];
}
