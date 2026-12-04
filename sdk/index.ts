/**
 * The authoring SDK: what a content pack writes its lessons with. Bundled into each pack
 * (`npm run packs`), so a pack brings the version it was written against.
 */
import type { ExamGenerator } from './exam';
import type { WorksheetGenerator } from './model';
import type { Subject } from './subject';

/**
 * The version of the data a pack hands the app (subjects, worksheets, stations, checks). Raised
 * when a change makes older packs wrong for the app; the app refuses a pack of another one.
 */
export const DATA_FORMAT = 1;

/** A pack's subject, as its `subject.ts` exports it by default. */
export const defineSubject = (subject: Subject): Subject => subject;

/** A lesson: a worksheet drawn anew for every seed. */
export const defineGenerator = (generator: WorksheetGenerator): WorksheetGenerator => generator;

/** An exam task drawn anew for every seed. */
export const defineExam = (exam: ExamGenerator): ExamGenerator => exam;

export type * from './subject';
export type * from './model';
export type * from './exam';
export type * from './text';
export { fixed, namesOf, circuitOf } from './model';
export { examPart, examSheet, askedOnly } from './exam';
export { Random } from './random';
