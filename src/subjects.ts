import type { ExamGenerator } from './exam/model';
import { EXAMS } from './exams';
import type { Localized } from './texts';
import type { WorksheetGenerator } from './worksheet/model';
import { INTRODUCTION, WORKSHEETS } from './worksheets';

/**
 * A subject: a start page of its own under a tab, with its Einführung, its task families (mapped
 * along what builds on what) and its exams. Electrical engineering is the only one so far; digital
 * and maths are to follow.
 */
export interface Subject {
  id: string;
  title: Localized;
  /** A line or two under the title on its start page: what the subject covers. */
  intro: Localized;
  introduction: WorksheetGenerator[];
  worksheets: WorksheetGenerator[];
  exams: ExamGenerator[];
}

export const ELECTRICAL: Subject = {
  id: 'electrical',
  title: { en: 'Electrical engineering', de: 'Elektrotechnik' },
  intro: {
    en: "From Ohm's law to equivalent sources, on real circuits. Every task is drawn anew with its own values, and every answer is checked by the Quantus engine.",
    de: 'Vom Ohmschen Gesetz bis zur Ersatzquelle, an echten Schaltungen. Jede Aufgabe wird mit eigenen Werten neu gezogen, und jede Antwort prüft die Quantus-Engine.',
  },
  introduction: INTRODUCTION,
  worksheets: WORKSHEETS,
  exams: EXAMS,
};

/** Every subject, in the order of the tabs; the first is the start page's. */
export const SUBJECTS: Subject[] = [ELECTRICAL];

/** The subject `id`, or the first for none or one not known. */
export const subjectOf = (id: string | undefined) => SUBJECTS.find((subject) => subject.id === id) ?? SUBJECTS[0];
