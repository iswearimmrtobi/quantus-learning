import { STATION_POINTS, scored } from '../exam/points';
import { practice, PRACTICE_ID } from '../practice';
import { lessonsOf, type Subject } from '../subjects';
import type { Localized } from '../texts';
import { fingerprint } from '../worksheet/fingerprint';
import { makeExam, sheetOf } from '../worksheet/sheet';
import { layOut, slotsOf, viewOf } from '../worksheet/state';
import type { Found, ResultTask } from './resultCode';

/** A task of a result as the packs loaded make it again: its title, its stations or parts. */
export interface Remade {
  title: Localized;
  /**
   * What makes its stations what they are besides the lesson and the level: the family a
   * "Gemischte Übung" drew and the variant drawn. Results that differ in it are in tables apart.
   */
  kind: string;
  /** The variant drawn, where the lesson has several to draw from. */
  variant?: Localized;
  /** A lesson: each station's title, as the Protokoll lists them; null where it is not shown on a desktop. */
  stations?: (Localized | null)[];
  /** An exam: each part's letter and the points it can give. */
  parts?: { letter: string; max: number }[];
  fingerprint: string;
}

/** The task of `task` made again from its seed, or null where its subject or lesson is not loaded here. */
export function remake(task: ResultTask, subjects: Subject[]): Remade | null {
  const subject = subjects.find((s) => s.id === task.subject);
  if (!subject) return null;
  const view = viewOf(task.level);
  if (task.kind === 'exam') {
    const generator = subject.exams.find((e) => e.id === task.id);
    if (!generator) return null;
    const exam = makeExam(generator, task.seed);
    return {
      title: exam.title,
      kind: '',
      parts: exam.parts.map((part) => ({ letter: part.letter, max: scored(slotsOf(layOut(part.worksheet, 'desktop', view))).length * STATION_POINTS })),
      fingerprint: exam.parts.map((part) => fingerprint(part.worksheet)).join('+'),
    };
  }
  const families = task.from ?? [];
  const drawnFrom = subject.worksheets.filter((w) => families.includes(w.family));
  const generator = task.id === PRACTICE_ID ? (drawnFrom.length ? practice(drawnFrom) : undefined) : lessonsOf(subject).find((w) => w.id === task.id);
  if (!generator) return null;
  const { worksheet, given } = sheetOf(generator, task.seed, task.given);
  const variant = generator.given.length > 1 ? generator.given.find((v) => v.id === given)?.label : undefined;
  return {
    title: worksheet.title,
    kind: `${worksheet.family}/${given}`,
    ...(variant && { variant }),
    stations: slotsOf(layOut(worksheet, 'desktop', view)).map((slot) => slot.station?.title ?? null),
    fingerprint: fingerprint(worksheet),
  };
}

/** A learner's row in a group: their result, and whether its task is still the one they worked on. */
export interface ResultRow {
  found: Found;
  /** The task was made differently when the code was made: the pack changed since. */
  changed: boolean;
}

/** The results for one task (one lesson or exam on one level, any seed of a class set), as a table. */
export interface ResultGroup {
  key: string;
  task: ResultTask;
  /** The task made from the first result's seed; null where it is not loaded here. */
  remade: Remade | null;
  rows: ResultRow[];
}

/** What a column of a lesson's group says over all its rows. */
export interface StationSummary {
  /** Learners who solved it, and who saw its solution. */
  solved: number;
  shown: number;
  /** Tries and hints, on average over the rows. */
  tries: number;
  hints: number;
}

/**
 * The results found, grouped by task: the same lesson or exam on the same level, drawn as the same
 * family (in a "Gemischte Übung") and variant, with as many stations or parts, whatever the seed, so
 * a class set lands in one table. Groups and rows keep the order they were pasted in.
 */
export function groupResults(found: Found[], subjects: Subject[]): ResultGroup[] {
  const groups = new Map<string, ResultGroup>();
  for (const item of found) {
    const { task } = item.result;
    const remade = remake(task, subjects);
    const shape = task.kind === 'lesson' ? `s${item.result.stations?.length ?? 0}` : `p${(item.result.parts ?? []).map((p) => p.points.length).join('.')}`;
    const key = [task.kind, task.subject, task.id, task.level, (task.from ?? []).join(','), remade?.kind ?? '', shape].join('|');
    let group = groups.get(key);
    if (!group) {
      group = { key, task, remade, rows: [] };
      groups.set(key, group);
    }
    group.rows.push({ found: item, changed: !!remade && !!task.fingerprint && remade.fingerprint !== task.fingerprint });
  }
  return [...groups.values()];
}

/** Each station's summary over the rows of a lesson's group. */
export function stationSummaries(group: ResultGroup): StationSummary[] {
  const count = group.rows[0]?.found.result.stations?.length ?? 0;
  const n = group.rows.length || 1;
  return Array.from({ length: count }, (_, k) => {
    const cells = group.rows.map((row) => row.found.result.stations![k]);
    return {
      solved: cells.filter((c) => c.status === 'solved').length,
      shown: cells.filter((c) => c.status === 'shown').length,
      tries: cells.reduce((sum, c) => sum + c.tries, 0) / n,
      hints: cells.reduce((sum, c) => sum + c.hints, 0) / n,
    };
  });
}

/**
 * The stations the class found hardest, worst first, at most `limit`: fewest solved, then most
 * tries and hints. Only those someone did not solve, or that took a try or a hint each on average.
 */
export function hardest(summaries: StationSummary[], rows: number, limit = 3): number[] {
  return summaries
    .map((summary, index) => ({ index, summary, help: summary.tries + summary.hints }))
    .filter(({ summary, help }) => summary.solved < rows || help >= 1)
    .sort((a, b) => a.summary.solved - b.summary.solved || b.help - a.help)
    .slice(0, limit)
    .map(({ index }) => index);
}

/** Points of an exam's row: each part's, and the total. */
export const rowPoints = (found: Found) => {
  const parts = (found.result.parts ?? []).map((part) => part.points.reduce((sum, p) => sum + p, 0));
  return { parts, total: parts.reduce((sum, p) => sum + p, 0) };
};

/** A cell of a CSV line, quoted where it needs it. */
const cell = (value: string | number) => {
  const text = String(value);
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/**
 * A group as CSV, `;` between cells (as spreadsheets in German read it): name, seed, intact, mode, time,
 * then each station's status with tries and hints, or each part's points and the total.
 */
export function groupCsv(group: ResultGroup, status: (status: string) => string): string {
  const lesson = group.task.kind === 'lesson';
  const width = lesson ? (group.rows[0]?.found.result.stations?.length ?? 0) : (group.rows[0]?.found.result.parts?.length ?? 0);
  const head = ['name', 'seed', 'intact', 'mode', 'seconds', ...Array.from({ length: width }, (_, k) => (lesson ? String(k + 1) : group.rows[0].found.result.parts![k].letter)), lesson ? 'solved' : 'points'];
  const lines = group.rows.map(({ found }) => {
    const { result } = found;
    const cells = lesson
      ? result.stations!.map((s) => `${status(s.status)} (${s.tries}/${s.hints})`)
      : rowPoints(found).parts.map(String);
    const total = lesson ? result.stations!.filter((s) => s.status === 'solved').length : rowPoints(found).total;
    return [result.name ?? '', result.task.seed, found.intact ? 'yes' : 'no', result.mode ?? 'learner', result.seconds ?? '', ...cells, total];
  });
  return [head, ...lines].map((line) => line.map(cell).join(';')).join('\n');
}
