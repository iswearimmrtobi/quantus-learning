// The Einführung and its clips (public/clips/) are CC BY 4.0, like content/: see content/LICENSE.md.
import type { WorksheetGenerator } from '@sdk/model';
import { FIRST_STEPS } from './first-steps';
import { TYPING_LESSON } from './typing';

/**
 * The Einführung every subject starts with (design/exercise-types.md § G): T1 Erste Schritte and
 * T2 Formeln eintippen, on everyday examples, part of the app. A pack's own Einführung (T3 on)
 * follows them.
 */
export const SHARED_INTRODUCTION: WorksheetGenerator[] = [FIRST_STEPS, TYPING_LESSON];

export { FIRST_STEPS, TYPING_LESSON };
