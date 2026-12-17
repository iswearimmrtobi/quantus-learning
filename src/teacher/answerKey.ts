import type { EditorElement } from '@quantus/circuit/model';
import type { Exam } from '@sdk/exam';
import { rightContext, solutionValue } from '../check';
import { kindOf } from '../kinds';
import type { Level } from '../settings';
import type { Localized } from '../texts';
import { DRAW_ID } from '../worksheet/draw';
import type { Worksheet } from '../worksheet/model';
import { counted, layOut, slotsOf, viewOf } from '../worksheet/state';

/** A station's line in the answer key: its solution as "Lösung ansehen" shows it. */
export interface KeyRow {
  number: number;
  title: Localized;
  /** How the solution is reached, as the station writes it. */
  solution: Localized;
  /** The value it names, LaTeX; null where there is no one value to name (a choice, a drawing). */
  value: string | null;
  /** The circuit a build station (A15) takes as its example. */
  example?: EditorElement[];
  /** The right options of a choice, or the steps of an order in their order. */
  items?: Localized[];
}

/** The right options of a choice (A1), or the steps of an order (A23) as they go. */
function itemsOf(check: Worksheet['parts'][number]['stations'][number]['check']): Localized[] | undefined {
  if (check.type === 'choice') return check.options.filter((option) => option.right).map((option) => option.text);
  if (check.type === 'order') return check.steps.map((step) => step.text);
  return undefined;
}

/** A part of the key: a whole worksheet, or a part of an exam with its letter. */
export interface KeyPart {
  letter?: string;
  rows: KeyRow[];
}

/**
 * The answer key of `worksheet` on `level`: each station asked there, with the solution the
 * learner sees on "Lösung ansehen", its value in `language` (its decimal comma). Optional stations
 * count for nothing and are left out.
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
    const example = station.check.type === 'build' ? station.check.example : undefined;
    const items = itemsOf(station.check);
    rows.push({ number: slot.number, title: station.title, solution: station.solution, value, ...(example && { example }), ...(items && { items }) });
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
