import type { Exam, ExamGenerator } from '../exam/model';
import { Random } from '../generate/random';
import type { Worksheet, WorksheetGenerator } from './model';

/**
 * The one way a task is made from its seed, in the app and in every test, so a link shows what the
 * tests checked. A variant of what is given, when chosen, is passed on as it is; without one, the
 * variant is drawn first from the seed's stream, then the worksheet from the rest of it.
 */
export function sheetOf(generator: WorksheetGenerator, seed: string, given?: string): { given: string; worksheet: Worksheet } {
  const random = new Random(seed);
  const variant = given ?? random.pick(generator.given).id;
  return { given: variant, worksheet: generator.make(random, variant) };
}

/** The worksheet `generator` makes from `seed` in the variant `given` (drawn from the seed without it). */
export const makeSheet = (generator: WorksheetGenerator, seed: string, given?: string): Worksheet => sheetOf(generator, seed, given).worksheet;

/** The exam `generator` makes from `seed`. */
export const makeExam = (generator: ExamGenerator, seed: string): Exam => generator.make(new Random(seed));
