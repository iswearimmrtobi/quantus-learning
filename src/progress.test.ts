import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanOf,
  EMPTY_PROGRESS,
  exportText,
  importText,
  lessonDone,
  loadProgress,
  markLesson,
  parseProgress,
  PROGRESS_VERSION,
  recordSheet,
  reloadProgress,
  saveProgress,
  savedSheet,
  sheetKey,
  SHEETS_KEPT,
  subjectProgress,
  lessonKey,
  type Shown,
} from './progress';
import { FRESH } from './worksheet/state';

const SERIES = lessonKey('electrical', 'series');

const shown: Shown[] = [
  { id: 'a', kind: 'A10' },
  { id: 'b', kind: 'A6' },
];
const sheet = (states = {}) => ({ subject: 'electrical', lesson: 'series', family: 'B4', seed: '1', given: null, states, checks: { checked: 0, right: 0 }, started: 0 });

describe('progress', () => {
  beforeEach(() => {
    const items = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => items.set(k, v) });
    reloadProgress();
  });

  it('takes a worksheet up again only on the task it was worked on', () => {
    const progress = recordSheet(EMPTY_PROGRESS, 'k', { ...sheet({ a: { ...FRESH, solved: true } }), fingerprint: 'p1' }, shown, 5);
    expect(savedSheet(progress, 'k', 'p1')).toMatchObject({ sheet: { fingerprint: 'p1' }, outdated: false });
    expect(savedSheet(progress, 'k', 'p2')).toEqual({ outdated: true });
    expect(savedSheet(progress, 'other', 'p1')).toEqual({ outdated: false });
  });

  it('counts the stations done', () => {
    const progress = recordSheet(EMPTY_PROGRESS, 'k', sheet({ a: { ...FRESH, solved: true } }), shown, 5);
    expect(progress.sheets.k).toMatchObject({ total: 2, done: 1, updated: 5 });
    expect(progress.lessons).toEqual({});
  });

  it('counts a worksheet finished once, with the stations missed', () => {
    const states = { a: { ...FRESH, solved: true }, b: { ...FRESH, solutionShown: true } };
    let progress = recordSheet(EMPTY_PROGRESS, 'k', sheet(states), shown, 5);
    expect(progress.lessons[SERIES]).toEqual({ finished: 1, last: 5, missed: ['A6'], clean: 0 });
    progress = recordSheet(progress, 'k', sheet(states), shown, 6);
    expect(progress.lessons[SERIES].finished).toBe(1);
    progress = recordSheet(progress, 'other', sheet({ a: { ...FRESH, solved: true }, b: { ...FRESH, solved: true, tries: 1 } }), shown, 7);
    expect(progress.lessons[SERIES]).toEqual({ finished: 2, last: 7, missed: [], clean: 1 });
  });

  it('counts the worksheets with no station missed, from the last one for progress saved before', () => {
    expect(cleanOf(undefined)).toBe(0);
    expect(cleanOf({ finished: 3, last: 1, missed: [] })).toBe(1);
    expect(cleanOf({ finished: 3, last: 1, missed: ['A6'] })).toBe(0);
    const old = { ...EMPTY_PROGRESS, lessons: { [SERIES]: { finished: 3, last: 1, missed: [] } } };
    const progress = recordSheet(old, 'k', sheet({ a: { ...FRESH, solved: true }, b: { ...FRESH, solved: true } }), shown, 5);
    expect(progress.lessons[SERIES].clean).toBe(2);
  });

  it('marks a lesson done or not done by hand, until a worksheet of it is finished', () => {
    let progress = markLesson(EMPTY_PROGRESS, 'electrical', 'series', true);
    expect(lessonDone(progress.lessons[SERIES])).toBe(true);
    const states = { a: { ...FRESH, solved: true }, b: { ...FRESH, solved: true } };
    progress = recordSheet(progress, 'k', sheet(states), shown, 5);
    progress = markLesson(progress, 'electrical', 'series', false);
    expect(lessonDone(progress.lessons[SERIES])).toBe(false);
    expect(progress.lessons[SERIES].finished).toBe(1);
    progress = recordSheet(progress, 'other', sheet(states), shown, 6);
    expect(lessonDone(progress.lessons[SERIES])).toBe(true);
    expect(progress.lessons[SERIES].marked).toBeUndefined();
  });

  it('keeps the newest worksheets, and what the lessons count', () => {
    let progress = recordSheet(EMPTY_PROGRESS, 'first', sheet({ a: { ...FRESH, solved: true }, b: { ...FRESH, solved: true } }), shown, 0);
    for (let i = 1; i <= SHEETS_KEPT; i++) progress = recordSheet(progress, `k${i}`, sheet(), shown, i);
    expect(Object.keys(progress.sheets)).toHaveLength(SHEETS_KEPT);
    expect(progress.sheets.first).toBeUndefined();
    expect(progress.lessons[SERIES].finished).toBe(1);
  });

  it('survives a reload', () => {
    const key = sheetKey('electrical', 'series', '42', null);
    saveProgress(recordSheet(loadProgress(), key, sheet({ a: { ...FRESH, tries: 2 } }), shown, 1));
    reloadProgress();
    expect(loadProgress().sheets[key].states.a.tries).toBe(2);
  });

  it('reads only its own format version', () => {
    expect(parseProgress(JSON.stringify({ ...EMPTY_PROGRESS, version: PROGRESS_VERSION + 1 }))).toBeNull();
    expect(parseProgress('not json')).toBeNull();
    expect(parseProgress(null)).toBeNull();
    expect(parseProgress(JSON.stringify(EMPTY_PROGRESS))).toEqual(EMPTY_PROGRESS);
  });

  it('keys a worksheet by subject, lesson, seed and what is given', () => {
    expect(sheetKey('electrical', 'series', '42', null)).not.toBe(sheetKey('electrical', 'series', '42', 'current'));
    expect(sheetKey('electrical', 'series', '42', null)).not.toBe(sheetKey('maths', 'series', '42', null));
    expect(sheetKey('electrical', 'mixed', '42', null, ['B1', 'B4'])).toBe('electrical|mixed|42||B1,B4');
  });

  it('keeps the lessons of two subjects apart, even with the same id', () => {
    const done = { a: { ...FRESH, solved: true }, b: { ...FRESH, solved: true } };
    let progress = recordSheet(EMPTY_PROGRESS, 'e', sheet(done), shown, 1);
    progress = markLesson(progress, 'maths', 'series', false);
    expect(lessonDone(subjectProgress(progress, 'electrical').lessons.series)).toBe(true);
    expect(lessonDone(subjectProgress(progress, 'maths').lessons.series)).toBe(false);
    expect(Object.keys(subjectProgress(progress, 'maths').sheets)).toEqual([]);
    expect(Object.keys(subjectProgress(progress, 'electrical').sheets)).toEqual(['e']);
  });

  it('takes progress kept before subjects over as the first subject’s', () => {
    const old = {
      version: 2,
      sheets: { 'series|42|': { lesson: 'series', family: 'B4', seed: '42', given: null, states: {}, checks: { checked: 0, right: 0 }, started: 0, updated: 1, total: 2, done: 0 } },
      lessons: { series: { finished: 2, last: 1, missed: [] } },
    };
    const progress = parseProgress(JSON.stringify(old))!;
    expect(progress.version).toBe(PROGRESS_VERSION);
    expect(progress.sheets[sheetKey('electrical', 'series', '42', null)]).toMatchObject({ subject: 'electrical', lesson: 'series' });
    expect(progress.lessons[SERIES]).toEqual({ finished: 2, last: 1, missed: [] });
  });

  it('goes out as a file and comes back, merged with what is there', () => {
    const done = { a: { ...FRESH, solved: true }, b: { ...FRESH, solved: true } };
    const here = recordSheet(recordSheet(EMPTY_PROGRESS, 'both', sheet(), shown, 10), 'here', sheet(done), shown, 11);
    const there = recordSheet(recordSheet(EMPTY_PROGRESS, 'both', sheet({ a: { ...FRESH, tries: 1 } }), shown, 20), 'there', sheet(), shown, 21);
    const merged = importText(here, exportText(there))!;
    expect(Object.keys(merged.sheets).sort()).toEqual(['both', 'here', 'there']);
    expect(merged.sheets.both.updated).toBe(20);
    expect(merged.lessons[SERIES].finished).toBe(1);
    expect(importText(here, exportText(EMPTY_PROGRESS))).toEqual(here);
    expect(importText(here, '{"version": 99}')).toBeNull();
  });
});
