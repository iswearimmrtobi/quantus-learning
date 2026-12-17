import type { EditorElement } from '@quantus/circuit/model';
import { circuitOf } from '@sdk/model';
import type { ExamGenerator } from '@sdk/exam';
import type { Level } from '../settings';
import type { Localized } from '../texts';
import { DRAW_ID, referenceFrames } from '../worksheet/draw';
import { withRightModels } from '../worksheet/answers';
import type { Worksheet, WorksheetFrame, WorksheetGenerator } from '../worksheet/model';
import { makeExam, sheetOf } from '../worksheet/sheet';
import { layOut, slotsOf, viewOf } from '../worksheet/state';

/** A task as a teacher's link gives it, for its card and its answer key. */
export interface Drawn {
  title: Localized;
  scenario: Localized;
  /** The variant drawn, by id: a lesson's. */
  given?: string;
  /** The worksheets: a lesson's one, or each part of an exam with its letter and what it asks. */
  sheets: { letter?: string; task?: Localized; worksheet: Worksheet }[];
}

/** The lesson `lesson` for `seed`, with the variant `given` or the one the seed draws. */
export function drawLesson(lesson: WorksheetGenerator, seed: string, given?: string): Drawn {
  const sheet = sheetOf(lesson, seed, given);
  return { title: sheet.worksheet.title, scenario: sheet.worksheet.scenario, given: sheet.given, sheets: [{ worksheet: sheet.worksheet }] };
}

/** The exam `generator` for `seed`. */
export function drawExam(generator: ExamGenerator, seed: string): Drawn {
  const exam = makeExam(generator, seed);
  return { title: exam.title, scenario: exam.scenario, sheets: exam.parts.map((part) => ({ letter: part.letter, task: part.task, worksheet: part.worksheet })) };
}

/** The sub-tasks of a lesson's parts, lettered a), b) …: those that have one. */
export const lessonParts = (worksheet: Worksheet) =>
  worksheet.parts.flatMap((part, index) => (part.task ? [{ letter: String.fromCharCode(97 + index), task: part.task }] : []));

/** A circuit as a picture shows it: its parts and its frames. */
export interface Figure {
  elements: EditorElement[];
  frames: WorksheetFrame[];
}

/** The learner draws the circuit first (A27) on `level`: the sheet does not show it. */
export const drawnByLearner = (worksheet: Worksheet, level: Level) =>
  slotsOf(layOut(worksheet, 'desktop', viewOf(level))).some((slot) => slot.id === DRAW_ID && !!slot.station);

/**
 * The circuit as the sheet shows it at the start on `level`, with its placeholders empty; null
 * without a circuit, or where the learner draws it.
 */
export function startFigure(worksheet: Worksheet, level: Level): Figure | null {
  const figure = circuitOf(worksheet);
  if (!figure || drawnByLearner(worksheet, level)) return null;
  return { elements: figure.circuit, frames: figure.frames };
}

/**
 * The circuit as the solution has it, for the answer key: with the right models in their frames.
 * Only where it tells more than the sheet: the learner draws it, or chooses models for it (A1).
 */
export function rightFigure(worksheet: Worksheet, level: Level): Figure | null {
  const figure = circuitOf(worksheet);
  if (!figure) return null;
  const models = [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further].some((s) => s.check.type === 'model');
  if (!models && !drawnByLearner(worksheet, level)) return null;
  return { elements: withRightModels(worksheet), frames: referenceFrames(worksheet) };
}
