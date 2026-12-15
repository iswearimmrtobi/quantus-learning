import { describe, expect, it } from 'vitest';
import type { Milestone } from '@sdk/subject';
import { DIGITAL_INTRO } from '../../content/digital-intro/subject';
import { ELECTRICAL } from '../../content/electrical/subject';
import { pageOfExam, pageOfFamily, pageSizes, pagesOf, pageSubject } from './pages';
import { worldSeed } from './seed';

const lesson = (family: string) => ({ id: family.toLowerCase(), family });
const milestone = (id: string, families: string[]): Milestone => ({ id, sign: id, title: { en: id, de: id }, how: { en: '', de: '' }, families });

describe('the pages of a world map', () => {
  it.each([
    [0, [0]],
    [1, [1]],
    [4, [4]],
    [5, [3, 2]],
    [6, [3, 3]],
    [7, [4, 3]],
    [8, [4, 4]],
    [9, [3, 3, 3]],
    [10, [4, 3, 3]],
  ])('take %i milestones as %j', (n, sizes) => {
    expect(pageSizes(n)).toEqual(sizes);
  });

  const families = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'];
  const subject = {
    worksheets: families.map(lesson),
    milestones: [milestone('m1', ['A1']), milestone('m2', ['A2']), milestone('m3', ['A4']), milestone('m4', ['A5']), milestone('m5', ['A6'])],
  };

  it('deal out the milestones, a family in none on the page before it', () => {
    expect(pagesOf(subject).map((p) => [p.milestones.map((m) => m.id), p.families])).toEqual([
      [['m1', 'm2', 'm3'], ['A1', 'A2', 'A3', 'A4']],
      [['m4', 'm5'], ['A5', 'A6', 'A7']],
    ]);
  });

  it('are one when the milestones are no chapters', () => {
    expect(pagesOf({ worksheets: subject.worksheets, milestones: [] })).toEqual([{ milestones: [], families }]);
  });

  it('put an exam on the page of its last family', () => {
    const pages = pagesOf(subject);
    expect(pageOfExam(pages, subject, ['A1', 'A6'])).toBe(1);
    expect(pageOfExam(pages, subject, ['A2'])).toBe(0);
    expect(pageOfExam(pages, subject, ['X'])).toBe(-1);
    expect(pageOfFamily(pages, 'A7')).toBe(1);
    expect(pageOfFamily(pages, undefined)).toBe(0);
  });

  it('leave a subject of four milestones or fewer as it is', () => {
    expect(pagesOf(ELECTRICAL)).toHaveLength(1);
    expect(pageSubject(ELECTRICAL, 0)).toBe(ELECTRICAL);
  });

  it('cut digital into two pages of three, each exam on one of them', () => {
    const pages = pagesOf(DIGITAL_INTRO);
    expect(pages.map((p) => p.milestones.length)).toEqual([3, 3]);
    expect(pages.flatMap((p) => p.families)).toEqual(DIGITAL_INTRO.worksheets.map((w) => w.family));
    const cut = pages.map((_, i) => pageSubject(DIGITAL_INTRO, i, pages));
    expect(cut.flatMap((s) => s.exams.map((e) => e.id)).sort()).toEqual(DIGITAL_INTRO.exams.map((e) => e.id).sort());
    expect(new Set(cut.map(worldSeed)).size).toBe(2);
  });
});
