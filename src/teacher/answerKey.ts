import type { Exam } from '@sdk/exam';
import { rightContext, solutionValue } from '../check';
import { kindOf } from '../kinds';
import type { Level } from '../settings';
import type { Localized } from '../texts';
import { DRAW_ID } from '../worksheet/draw';
import type { Worksheet } from '../worksheet/model';
import { counted, layOut, slotsOf, viewOf } from '../worksheet/state';

/** A station's line in the answer key. */
export interface KeyRow {
  number: number;
  title: Localized;
  /** The solution as "Lösung ansehen" names it, LaTeX; null where there is no one value to name. */
  value: string | null;
  /** Answered on the figure (a drawing, marks) or with no one right answer: the teacher looks at it. */
  byHand: boolean;
}

/** A part of the key: a whole worksheet, or a part of an exam with its letter. */
export interface KeyPart {
  letter?: string;
  rows: KeyRow[];
}

/**
 * The answer key of `worksheet` on `level`: each station asked there, with the solution the
 * learner sees on "Lösung ansehen", in `language` (its decimal comma). Optional stations count for
 * nothing and are left out.
 */
export async function answerKey(worksheet: Worksheet, level: Level, language: string): Promise<KeyRow[]> {
  const slots = counted(slotsOf(layOut(worksheet, 'desktop', viewOf(level))));
  const context = await rightContext(worksheet, slots);
  const rows: KeyRow[] = [];
  for (const slot of slots) {
    const station = slot.station!;
    const onFigure = slot.id === DRAW_ID || !!kindOf(station.check.type).onFigure;
    let value: string | null = null;
    if (!onFigure) {
      try {
        value = await solutionValue(station.check, null, context, language);
      } catch {
        value = null;
      }
    }
    rows.push({ number: slot.number, title: station.title, value, byHand: value === null });
  }
  return rows;
}

/**
 * The answer key of `exam` on `level`, part by part. Each part has the task's own values: the
 * values a part takes from earlier ones are the right results there.
 */
export async function examAnswerKey(exam: Exam, level: Level, language: string): Promise<KeyPart[]> {
  const parts: KeyPart[] = [];
  for (const part of exam.parts) parts.push({ letter: part.letter, rows: await answerKey(part.worksheet, level, language) });
  return parts;
}
