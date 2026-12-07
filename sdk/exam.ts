import type { Random } from '@sdk/random';
import type { Language, Localized } from '@sdk/text';
import { circuitOf, type Station, type Worksheet } from '@sdk/model';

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
 * A result of an earlier part that a later part takes: the answer to the value station `station`
 * of part `from` (by index) sets the value `field` of `element` here, on a circuit figure the
 * field (`r`, `u`, `i`) of that part. While that answer is wrong, a result worked out from it
 * counts (Folgefehler).
 */
export interface Carry {
  from: number;
  station: string;
  element: string;
  field: string;
}

/**
 * An exam as it is drawn anew for every seed. `families`: the task families its parts come from;
 * it is offered once they are done.
 */
export interface ExamGenerator {
  id: string;
  title: Localized;
  /** The languages its texts are written in, if not its subject's (`Subject.languages`). */
  languages?: Language[];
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
  // A model chosen fills a frame of the circuit figure: without it the circuit is not complete.
  const models = circuitOf(worksheet) ? all.filter((s) => s.check.type === 'model').map((s) => s.id) : [];
  const kept = new Set([...keep, ...models]);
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
    parts: [{ title, task, stations: only([...worksheet.parts.flatMap((part) => part.stations), ...worksheet.further]) }],
    further: [],
  };
}

/** How a part goes on from the earlier ones, and what it asks. */
export interface PartOptions {
  /** Values of its circuit that are results of earlier parts. */
  carries?: Carry[];
  /** The earlier part (by index) whose drawing it goes on from. */
  startsFrom?: number;
  /** The quantities its task asks for (by id): Gesucht (A28) lists only these, not every one the family's sheet asks. */
  asked?: string[];
}

/**
 * A part of an exam from a family's worksheet: the stations `keep` (see `examSheet`); the parts its
 * carries set are open in A27, as the text gives no value for them.
 */
export function examPart(letter: string, task: Localized, worksheet: Worksheet, keep: string[], { carries = [], startsFrom, asked }: PartOptions = {}): ExamPart {
  const kept = examSheet(worksheet, keep, task, { en: `Part ${letter})`, de: `Teil ${letter})` });
  const sheet = asked ? askedOnly(kept, asked) : kept;
  const figure = circuitOf(sheet);
  const open = [...new Set([...(figure?.open ?? []), ...carries.map((c) => c.element)])];
  return { letter, task, worksheet: figure && open.length ? { ...sheet, figure: { ...figure, open } } : sheet, ...(carries.length ? { carries } : {}), ...(startsFrom !== undefined ? { startsFrom } : {}) };
}

/** `worksheet` with Gesucht (A28) asking only the quantities `ids`, in its order; a sheet without Gesucht as it is. */
export function askedOnly(worksheet: Worksheet, ids: string[]): Worksheet {
  const stations = worksheet.parts.flatMap((p) => p.stations);
  const station = stations.find((s) => s.check.type === 'asked');
  if (station?.check.type !== 'asked') return worksheet;
  const missing = ids.filter((id) => !(station.check as { quantities: { id: string }[] }).quantities.some((q) => q.id === id));
  if (missing.length) throw new Error(`${worksheet.id} does not ask ${missing.join(', ')}`);
  const check = { ...station.check, quantities: station.check.quantities.filter((q) => ids.includes(q.id)) };
  return { ...worksheet, parts: worksheet.parts.map((p) => ({ ...p, stations: p.stations.map((s) => (s === station ? { ...s, check } : s)) })) };
}
