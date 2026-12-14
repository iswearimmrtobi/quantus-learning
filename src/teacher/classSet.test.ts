import { describe, expect, it } from 'vitest';
import { classSeeds, groupLabel, MAX_GROUPS } from './classSet';
import { drawLesson } from './task';
import { ELECTRICAL } from '../../content/electrical/subject';

describe('class set', () => {
  it('labels groups A to Z, then AA on', () => {
    expect([0, 1, 25, 26, 27, 29].map(groupLabel)).toEqual(['A', 'B', 'Z', 'AA', 'AB', 'AD']);
  });

  it('draws a seed per group from the one seed, the same every time', () => {
    expect(classSeeds('7b', 3)).toEqual([
      { group: 'A', seed: '7b-A' },
      { group: 'B', seed: '7b-B' },
      { group: 'C', seed: '7b-C' },
    ]);
    expect(classSeeds('7b', 3)).toEqual(classSeeds('7b', 3));
  });

  it('keeps the count between 2 and the most groups', () => {
    expect(classSeeds('x', 1)).toHaveLength(2);
    expect(classSeeds('x', Number.NaN)).toHaveLength(2);
    expect(classSeeds('x', 99)).toHaveLength(MAX_GROUPS);
    expect(new Set(classSeeds('x', 99).map((g) => g.group)).size).toBe(MAX_GROUPS);
  });

  it('gives the groups different values', () => {
    const lesson = ELECTRICAL.worksheets.find((w) => w.family === 'B1')!;
    const scenarios = classSeeds('class', 6).map(({ seed }) => JSON.stringify(drawLesson(lesson, seed, lesson.given[0].id).sheets[0].worksheet));
    expect(new Set(scenarios).size).toBeGreaterThan(1);
  });
});
