import { useMemo, useSyncExternalStore } from 'react';
import type { EditorElement } from '@quantus/circuit/model';
import type { Drawing } from './worksheet/drawing';
import type { StationKind } from './worksheet/model';
import { isDone, type StationState } from './worksheet/state';

/** Raised when the stored format changes; progress of another version is not read. */
export const PROGRESS_VERSION = 3;
const KEY = 'quantus-learning.progress';
/** The worksheets kept with their stations; the oldest go first. What a lesson counts stays. */
export const SHEETS_KEPT = 40;

/** A worksheet as far as the learner got: enough to take it up again after a reload. */
export interface SheetProgress {
  /** The subject (content pack) of its lesson. */
  subject: string;
  /** The lesson (worksheet generator) it was drawn from, and its task family. */
  lesson: string;
  family: string;
  /** What draws it, as its link gives them. */
  seed: string;
  given: string | null;
  /** The task it was worked on (`fingerprint`): a task changed since does not take it up again. */
  fingerprint?: string;
  states: Record<string, StationState>;
  /** Results checked, and how many were right, for the Protokoll. */
  checks: { checked: number; right: number };
  /** The marks drawn on the figure, and the circuit as the learner changed it. */
  drawing?: Drawing;
  elements?: EditorElement[];
  started: number;
  /** When the learner finished it, by "Finish" or with every station done: the working time stops there. */
  ended?: number;
  updated: number;
  /** The stations shown, and how many of them are done (solved or their solution seen). */
  total: number;
  done: number;
}

/** What a lesson counts over all its worksheets. */
export interface LessonProgress {
  /** Worksheets finished: every station shown done. */
  finished: number;
  /** When the last one was finished, and the kinds of the stations missed on it. */
  last: number;
  missed: StationKind[];
  /** Worksheets finished with no station missed; progress saved before it was counted has none (see `cleanOf`). */
  clean?: number;
  /** Marked done (true) or not done (false) by hand, over what the worksheets say; a worksheet finished since clears it. */
  marked?: boolean;
}

export interface Progress {
  version: typeof PROGRESS_VERSION;
  /** By `sheetKey`. */
  sheets: Record<string, SheetProgress>;
  /** By `lessonKey`: two packs may have a lesson of the same id. */
  lessons: Record<string, LessonProgress>;
}

export const EMPTY_PROGRESS: Progress = { version: PROGRESS_VERSION, sheets: {}, lessons: {} };

/** A worksheet's key: the subject, the lesson and what draws it, so the same link takes it up again. */
export const sheetKey = (subject: string, lesson: string, seed: string, given: string | null, from?: string[]) =>
  [subject, lesson, seed, given ?? '', ...(from?.length ? [from.join(',')] : [])].join('|');

/** A lesson's key in the progress: its subject and its id. */
export const lessonKey = (subject: string, lesson: string) => `${subject}/${lesson}`;

/** The subject whose lessons the progress of version 2 holds: the only one there was. */
const FIRST_SUBJECT = 'electrical';

/**
 * Progress of version 2, kept before lessons belonged to a subject: everything in it was the
 * first subject's.
 */
function fromVersion2(data: { sheets: Record<string, Omit<SheetProgress, 'subject'>>; lessons: Record<string, LessonProgress> }): Progress {
  return {
    version: PROGRESS_VERSION,
    sheets: Object.fromEntries(Object.entries(data.sheets).map(([key, sheet]) => [`${FIRST_SUBJECT}|${key}`, { ...sheet, subject: FIRST_SUBJECT }])),
    lessons: Object.fromEntries(Object.entries(data.lessons).map(([id, lesson]) => [lessonKey(FIRST_SUBJECT, id), lesson])),
  };
}

/**
 * The progress of `subject` alone, its lessons by their bare id, as the start page, the path and
 * the badges read it.
 */
export function subjectProgress(progress: Progress, subject: string): Progress {
  const prefix = lessonKey(subject, '');
  return {
    version: PROGRESS_VERSION,
    sheets: Object.fromEntries(Object.entries(progress.sheets).filter(([, sheet]) => sheet.subject === subject)),
    lessons: Object.fromEntries(Object.entries(progress.lessons).flatMap(([key, lesson]) => (key.startsWith(prefix) ? [[key.slice(prefix.length), lesson]] : []))),
  };
}

/**
 * The worksheet kept under `key`, if it was worked on the task `print` is the fingerprint of;
 * `outdated` when it was worked on a task that has changed since, whose answers no longer fit.
 */
export function savedSheet(progress: Progress, key: string, print: string): { sheet?: SheetProgress; outdated: boolean } {
  const sheet = progress.sheets[key];
  if (!sheet) return { outdated: false };
  return sheet.fingerprint === print ? { sheet, outdated: false } : { outdated: true };
}

/** Missed: its solution seen before it was solved, or solved only after two wrong tries. */
export const missed = (state: StationState) => (state.solutionShown && !state.solved) || state.tries >= 2;

/** Progress as stored, or nothing if it is not of this version. */
export function parseProgress(text: string | null): Progress | null {
  if (!text) return null;
  try {
    const data = JSON.parse(text) as Partial<Progress> | { version: 2; sheets: Record<string, Omit<SheetProgress, 'subject'>>; lessons: Record<string, LessonProgress> };
    if (data?.version === 2 && typeof data.sheets === 'object' && typeof data.lessons === 'object') return fromVersion2(data);
    if (data?.version !== PROGRESS_VERSION || typeof data.sheets !== 'object' || typeof data.lessons !== 'object') return null;
    return { version: PROGRESS_VERSION, sheets: data.sheets ?? {}, lessons: data.lessons ?? {} };
  } catch {
    return null;
  }
}

/** The stations shown on a worksheet, with their kinds, as `recordSheet` counts them. */
export interface Shown {
  id: string;
  kind: StationKind;
}

/**
 * `progress` with the worksheet `key` as it is now. The first time every station shown is done,
 * the lesson counts it finished, with the stations missed. Only the newest `SHEETS_KEPT`
 * worksheets are kept.
 */
export function recordSheet(
  progress: Progress,
  key: string,
  sheet: Omit<SheetProgress, 'updated' | 'total' | 'done'>,
  shown: Shown[],
  now: number,
): Progress {
  const before = progress.sheets[key];
  const done = shown.filter((s) => isDone(sheet.states[s.id])).length;
  const next: SheetProgress = { ...sheet, updated: now, total: shown.length, done };
  const lessons = { ...progress.lessons };
  const wasFinished = before && before.total > 0 && before.done >= before.total;
  if (shown.length > 0 && done === shown.length && !wasFinished) {
    const key = lessonKey(sheet.subject, sheet.lesson);
    const lesson = lessons[key];
    const missedNow = shown.filter((s) => missed(sheet.states[s.id])).map((s) => s.kind);
    lessons[key] = {
      finished: (lesson?.finished ?? 0) + 1,
      last: now,
      missed: missedNow,
      clean: cleanOf(lesson) + (missedNow.length ? 0 : 1),
    };
  }
  return { ...progress, sheets: newest({ ...progress.sheets, [key]: next }), lessons };
}

/** `progress` with the lesson `id` of `subject` marked done or not done by hand. */
export function markLesson(progress: Progress, subject: string, id: string, done: boolean): Progress {
  const key = lessonKey(subject, id);
  const lesson = progress.lessons[key] ?? { finished: 0, last: 0, missed: [] };
  return { ...progress, lessons: { ...progress.lessons, [key]: { ...lesson, marked: done } } };
}

/**
 * The worksheets of a lesson finished with no station missed. Progress saved before they were
 * counted has only the last one's: one if nothing was missed on it.
 */
export const cleanOf = (lesson: LessonProgress | undefined) =>
  lesson?.clean ?? (lesson && lesson.finished > 0 && !lesson.missed.length ? 1 : 0);

/** A lesson done: marked so by hand, else a worksheet of it finished. */
export const lessonDone = (lesson: LessonProgress | undefined) => lesson?.marked ?? (lesson?.finished ?? 0) > 0;

/** The worksheets kept: the newest `SHEETS_KEPT`. */
const newest = (sheets: Record<string, SheetProgress>) =>
  Object.fromEntries(
    Object.entries(sheets)
      .sort(([, a], [, b]) => b.updated - a.updated)
      .slice(0, SHEETS_KEPT),
  );

/** The progress as a file's text, to keep it or take it to another browser. */
export const exportText = (progress: Progress) => JSON.stringify({ app: 'quantus-learning', ...progress }, null, 1);

/**
 * `current` with the progress of a file added: of a worksheet in both, the one worked on last;
 * of a lesson, the more worksheets finished and the stations missed on the last one. Null if the
 * file holds no progress of this version.
 */
export function importText(current: Progress, text: string): Progress | null {
  const imported = parseProgress(text);
  if (!imported) return null;
  const sheets = { ...current.sheets };
  for (const [key, sheet] of Object.entries(imported.sheets)) if (!sheets[key] || sheets[key].updated < sheet.updated) sheets[key] = sheet;
  const lessons = { ...current.lessons };
  for (const [id, lesson] of Object.entries(imported.lessons)) {
    const own = lessons[id];
    const marked = own?.marked ?? lesson.marked;
    lessons[id] = own
      ? {
          finished: Math.max(own.finished, lesson.finished),
          clean: Math.max(cleanOf(own), cleanOf(lesson)),
          ...(own.last >= lesson.last ? { last: own.last, missed: own.missed } : { last: lesson.last, missed: lesson.missed }),
          ...(marked !== undefined ? { marked } : {}),
        }
      : lesson;
  }
  return { version: PROGRESS_VERSION, sheets: newest(sheets), lessons };
}

/** A finished worksheet: every station shown is done. */
export const finished = (sheet: SheetProgress) => sheet.total > 0 && sheet.done >= sheet.total;

// The store: one copy for the whole page, saved on every change.

let stored: Progress | undefined;
const listeners = new Set<() => void>();

export function loadProgress(): Progress {
  if (!stored) {
    try {
      stored = parseProgress(localStorage.getItem(KEY)) ?? EMPTY_PROGRESS;
    } catch {
      stored = EMPTY_PROGRESS;
    }
  }
  return stored;
}

export function saveProgress(next: Progress) {
  stored = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Full or blocked: the progress lasts until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

/** Forgets the copy in memory, so the next load reads the storage again (for tests). */
export function reloadProgress() {
  stored = undefined;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The progress, following every change; of `subject` alone if given (see `subjectProgress`). */
export function useProgress(subject?: string): Progress {
  const progress = useSyncExternalStore(subscribe, loadProgress);
  return useMemo(() => (subject === undefined ? progress : subjectProgress(progress, subject)), [progress, subject]);
}
