import { describe, expect, it } from 'vitest';
import { EMPTY_PROGRESS, type Progress } from '../progress';
import { ELECTRICAL, WORKSHEETS } from '../../content/electrical/subject';
import { examWaitsFor, familiesDone, nextLesson, waitsFor } from './families';

const BUILDS_ON = ELECTRICAL.buildsOn;
const lessons = WORKSHEETS.map(({ id, family }) => ({ id, family }));
const finished = (...ids: string[]): Progress => ({
  ...EMPTY_PROGRESS,
  lessons: Object.fromEntries(ids.map((id) => [id, { finished: 1, last: 0, missed: [] }])),
});

describe('family dependencies', () => {
  it('only name families of the catalogue, and none builds on itself, not even through others', () => {
    const before = (family: string, seen: string[]): void => {
      for (const b of BUILDS_ON[family] ?? []) {
        expect(b).toMatch(/^B\d+$/);
        expect([...seen, family], `${[...seen, family].join(' → ')} → ${b}`).not.toContain(b);
        before(b, [...seen, family]);
      }
    };
    for (const family of Object.keys(BUILDS_ON)) before(family, []);
  });

  it('offers a family once the ones it builds on are done', () => {
    expect(waitsFor('B0', new Set(), lessons, BUILDS_ON)).toEqual([]);
    expect(waitsFor('B1', new Set(), lessons, BUILDS_ON)).toEqual(['B0']);
    expect(waitsFor('B4', new Set(['B0']), lessons, BUILDS_ON)).toEqual(['B1']);
    expect(waitsFor('B7', new Set(['B1', 'B4']), lessons, BUILDS_ON)).toEqual(['B5']);
    expect(waitsFor('B7', new Set(['B1', 'B4', 'B5']), lessons, BUILDS_ON)).toEqual([]);
  });

  it('is not held up by a family that has no lesson yet', () => {
    expect(waitsFor('B9', new Set(), [{ id: 'mixed', family: 'B7' }], BUILDS_ON)).toEqual(['B7']);
    expect(waitsFor('B9', new Set(), [], BUILDS_ON)).toEqual([]);
  });

  it('counts a family done once a worksheet of it is finished', () => {
    expect(familiesDone(EMPTY_PROGRESS, lessons)).toEqual(new Set());
    const ohm = WORKSHEETS.find((w) => w.family === 'B1')!;
    expect(familiesDone(finished(ohm.id), lessons)).toEqual(new Set(['B1']));
  });

  it('leads from every lesson back to a family that builds on none', () => {
    for (const { family } of lessons) {
      let open = [family];
      for (let step = 0; step < 10 && open.length; step++) open = open.flatMap((f) => BUILDS_ON[f] ?? []);
      expect(open).toEqual([]);
    }
  });
});

describe('exams', () => {
  it('are unlocked once every family they use is done', () => {
    expect(examWaitsFor(['B6', 'B3', 'B5'], new Set(['B1', 'B3']), lessons)).toEqual(['B6', 'B5']);
    expect(examWaitsFor(['B6', 'B3', 'B5'], new Set(['B3', 'B5', 'B6']), lessons)).toEqual([]);
  });

  it('are not held up by a family that has no lesson yet', () => {
    expect(examWaitsFor(['B6', 'B17'], new Set(['B6']), lessons)).toEqual([]);
  });
});

describe('next lesson', () => {
  const [a, b, c] = lessons;
  it('goes on with the first lesson after this one not done yet', () => {
    expect(nextLesson(a.id, lessons, EMPTY_PROGRESS)?.id).toBe(b.id);
    expect(nextLesson(a.id, lessons, finished(b.id))?.id).toBe(c.id);
  });
  it('goes back to an earlier one when every later one is done, and to none when all are', () => {
    const last = lessons[lessons.length - 1];
    expect(nextLesson(last.id, lessons, EMPTY_PROGRESS)?.id).toBe(a.id);
    expect(nextLesson(last.id, lessons, finished(...lessons.map((l) => l.id)))).toBeNull();
  });
});
