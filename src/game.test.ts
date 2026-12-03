import { describe, expect, it } from 'vitest';
import { badges, levelOf, LEVEL_STEP, points, POINTS, stars } from './game';
import { EMPTY_PROGRESS, type Progress } from './progress';

describe('stars', () => {
  it('gives one for a worksheet finished, two for one with nothing missed, three for three such', () => {
    expect(stars(undefined)).toBe(0);
    expect(stars({ finished: 0, last: 0, missed: [], marked: true })).toBe(0);
    expect(stars({ finished: 2, last: 1, missed: ['A6'], clean: 0 })).toBe(1);
    expect(stars({ finished: 2, last: 1, missed: ['A6'], clean: 1 })).toBe(2);
    expect(stars({ finished: 5, last: 1, missed: [], clean: 3 })).toBe(3);
  });

  it('reads progress saved before worksheets with nothing missed were counted', () => {
    expect(stars({ finished: 4, last: 1, missed: [] })).toBe(2);
    expect(stars({ finished: 4, last: 1, missed: ['A10'] })).toBe(1);
  });
});

const progress = (lessons: Progress['lessons']): Progress => ({ ...EMPTY_PROGRESS, lessons });
const lesson = (finished: number, clean = 0) => ({ finished, last: 1, missed: [], clean });

describe('points and level', () => {
  it("counts the worksheets finished, the Einführung's less, and those with nothing missed more", () => {
    expect(points(EMPTY_PROGRESS)).toBe(0);
    expect(points(progress({ ohm: lesson(2, 1), 'intro-typing': lesson(1, 1), series: { ...lesson(0), marked: true } }))).toBe(
      2 * POINTS.sheet + POINTS.clean + POINTS.introduction + POINTS.clean,
    );
  });

  it('needs more points for each level than for the one before', () => {
    expect(levelOf(0)).toEqual({ level: 1, from: 0, to: LEVEL_STEP });
    expect(levelOf(LEVEL_STEP - 1).level).toBe(1);
    expect(levelOf(LEVEL_STEP)).toEqual({ level: 2, from: LEVEL_STEP, to: 3 * LEVEL_STEP });
    expect(levelOf(3 * LEVEL_STEP).level).toBe(3);
    for (let p = 0; p < 10_000; p += 137) {
      const { from, to } = levelOf(p);
      expect(from <= p && p < to, String(p)).toBe(true);
    }
  });
});

describe('badges', () => {
  const introduction = [{ id: 'intro-a', family: 'T1' }];
  const worksheets = [
    { id: 'ohm', family: 'B1' },
    { id: 'series', family: 'B4' },
    { id: 'parallel', family: 'B5' },
    { id: 'mixed', family: 'B7' },
  ];
  const milestones = [
    { id: 'basics', sign: 'Ω', title: { en: 'Basics' }, how: { en: '…' }, families: ['B1', 'B4', 'B5'] },
    { id: 'networks', sign: 'Σ', title: { en: 'Networks' }, how: { en: '…' }, families: ['B7', 'B10'] },
  ];
  const earned = (lessons: Progress['lessons']) =>
    badges({ progress: progress(lessons), introduction, worksheets, milestones })
      .filter((b) => b.earned)
      .map((b) => b.id);

  it('earns none without progress, and none for topics marked done by hand', () => {
    expect(earned({})).toEqual([]);
    expect(earned({ ohm: { ...lesson(0), marked: true }, series: { ...lesson(0), marked: true }, parallel: { ...lesson(0), marked: true } })).toEqual([]);
  });

  it('earns each for its milestone', () => {
    expect(earned({ ohm: { finished: 1, last: 1, missed: ['A6'], clean: 0 } })).toEqual(['first']);
    expect(earned({ 'intro-a': lesson(1, 1) })).toEqual(['first', 'introduction', 'clean']);
    expect(earned({ ohm: lesson(1, 1), series: lesson(1, 1), parallel: lesson(1, 1) })).toEqual(['first', 'clean', 'half', 'basics']);
    expect(earned({ ohm: lesson(10, 3) })).toEqual(['first', 'clean', 'threeStars', 'ten']);
    // B10 has no lesson here: B7 alone makes the networks.
    expect(earned({ ohm: { finished: 1, last: 1, missed: ['A6'], clean: 0 }, series: { finished: 1, last: 1, missed: ['A6'], clean: 0 }, parallel: { finished: 1, last: 1, missed: ['A6'], clean: 0 }, mixed: { finished: 1, last: 1, missed: ['A6'], clean: 0 } })).toEqual([
      'first',
      'half',
      'all',
      'basics',
      'networks',
    ]);
  });
});
