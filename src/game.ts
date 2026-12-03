import { cleanOf, type LessonProgress } from './progress';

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
