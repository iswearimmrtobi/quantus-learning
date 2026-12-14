import type { ExamGenerator } from '@sdk/exam';
import { GREENHOUSE } from './greenhouse';
import { WEATHER } from './weather';

/** Every exam task, in the order the lesson list shows them (design/exercise-types.md § E). */
export const EXAMS: ExamGenerator[] = [WEATHER, GREENHOUSE];
