/**
 * The authoring SDK: what a content pack writes its lessons with. Bundled into each pack
 * (`npm run packs`), so a pack brings the version it was written against.
 */
import type { ExamGenerator } from '@sdk/exam';
import type { WorksheetGenerator } from '@sdk/model';
import type { Subject } from '@sdk/subject';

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

export type * from '@sdk/subject';
export type * from '@sdk/model';
export type * from '@sdk/exam';
export type * from '@sdk/text';
export { fixed, namesOf, circuitOf } from '@sdk/model';
export { examPart, examSheet, askedOnly } from '@sdk/exam';
export { Random } from '@sdk/random';
export { hint, hints, valueStation, tendencyStation, milliamperes, givenStation, modelChoice } from '@sdk/builders';
export type { HintText, TendencyQuantity, Given, ModelSpec } from '@sdk/builders';
export { wireFor } from '@sdk/circuit';
export { LANGUAGES, text, both, join, capital, writer, value } from '@sdk/text';
export { languagesOf } from '@sdk/subject';
