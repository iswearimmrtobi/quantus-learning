import type { Random } from '../generate/random';
import type { Localized } from '../texts';
import type { Station, Worksheet } from '../worksheet/model';

/**
 * An exam task (design/exercise-types.md § E): one scenario from real life, told once, and its
 * parts a), b), c) …, each a family's worksheet made in that scenario. Later parts use the results
 * of earlier ones.
 */
export interface Exam {
  id: string;
  title: Localized;
  /** The story every part plays in. */
  scenario: Localized;
  parts: ExamPart[];
}

/** A part of an exam: its letter, and a family's worksheet with the stations the part asks. */
export interface ExamPart {
  /** `a`, `b`, … */
  letter: string;
  /** What the part asks, as the exam sheet writes it after the letter. */
  task: Localized;
  worksheet: Worksheet;
  /** Values of its circuit that are results of earlier parts. */
  carries?: Carry[];
  /** The earlier part (by index) whose drawing the circuit goes on from: the drawing (A27) starts with it. */
  startsFrom?: number;
}

/**
 * A result of an earlier part that a later part's circuit takes: the answer to the value station
 * `station` of part `from` (by index) sets the field `field` of the part `element` here. While that
 * answer is wrong, a result worked out from it counts (Folgefehler).
 */
export interface Carry {
  from: number;
  station: string;
  element: string;
  field: 'r' | 'u' | 'i';
}

/**
 * An exam as it is drawn anew for every seed. `families`: the task families its parts come from;
 * it is offered once they are done.
 */
export interface ExamGenerator {
  id: string;
  title: Localized;
  families: string[];
  make(random: Random): Exam;
}

/**
 * `worksheet` with only the stations `keep` (by id) of its parts and Weiterdenken, in its order,
 * as one part of an exam under the heading `title`: the models that complete its figure (A1) stay,
 * a station waits for the stations kept that it waited for, through those left out, and the
 * sub-task is the exam's.
 */
export function examSheet(worksheet: Worksheet, keep: string[], task: Localized, title: Localized = task): Worksheet {
  const all = [...worksheet.parts.flatMap((part) => part.stations), ...worksheet.further];
  const missing = keep.filter((id) => !all.some((s) => s.id === id));
  if (missing.length) throw new Error(`${worksheet.id} has no station ${missing.join(', ')}`);
  // A model chosen fills a frame of the figure: without it the circuit is not complete.
  const kept = new Set([...keep, ...all.filter((s) => s.check.type === 'model').map((s) => s.id)]);
  // What a station waits for among those kept: through a station left out, what that one waited for.
  const waits = (ids: string[], seen = new Set<string>()): string[] =>
    ids.flatMap((id) => {
      if (seen.has(id)) return [];
      seen.add(id);
      return kept.has(id) ? [id] : waits(all.find((s) => s.id === id)?.after ?? [], seen);
    });
  const only = (stations: Station[]) => stations.filter((s) => kept.has(s.id)).map((s) => (s.after ? { ...s, after: [...new Set(waits(s.after))] } : s));
  return {
    ...worksheet,
    tasks: [task],
    parts: [{ title, stations: only([...worksheet.parts.flatMap((part) => part.stations), ...worksheet.further]) }],
    further: [],
  };
}

/**
 * A part of an exam from a family's worksheet: the stations `keep` (see `examSheet`); the parts its
 * carries set are open in A27, as the text gives no value for them. `startsFrom`: the earlier part
 * whose drawing it goes on from.
 */
export function examPart(letter: string, task: Localized, worksheet: Worksheet, keep: string[], carries: Carry[] = [], startsFrom?: number): ExamPart {
  const sheet = examSheet(worksheet, keep, task, { en: `Part ${letter})`, de: `Teil ${letter})` });
  const open = [...new Set([...(sheet.open ?? []), ...carries.map((c) => c.element)])];
  return { letter, task, worksheet: open.length ? { ...sheet, open } : sheet, ...(carries.length ? { carries } : {}), ...(startsFrom !== undefined ? { startsFrom } : {}) };
}
