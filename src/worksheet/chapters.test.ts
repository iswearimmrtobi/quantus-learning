import { describe, expect, it } from 'vitest';
import type { Milestone } from '@sdk/subject';
import { DIGITAL_INTRO } from '../../content/digital-intro/subject';
import { ELECTRICAL } from '../../content/electrical/subject';
import { chaptersOf, openChapter } from './chapters';

const lesson = (family: string) => ({ id: family.toLowerCase(), family });
const milestone = (id: string, families: string[]): Milestone => ({ id, sign: id, title: { en: id, de: id }, how: { en: '', de: '' }, families });

describe('the chapters of a subject', () => {
  const lessons = ['A1', 'A2', 'A3', 'A4', 'A5'].map(lesson);

  it('are its milestones in the catalogue’s order, with the families in none between them', () => {
    const chapters = chaptersOf(lessons, [milestone('one', ['A1', 'A2']), milestone('two', ['A4'])]);
    expect(chapters.map((c) => [c.milestone?.id, c.lessons.map((l) => l.family)])).toEqual([
      ['one', ['A1', 'A2']],
      [undefined, ['A3']],
      ['two', ['A4']],
      [undefined, ['A5']],
    ]);
  });

  it('are one chapter when no milestone covers a family, or one is cut in two by others', () => {
    expect(chaptersOf(lessons, [])).toEqual([{ milestone: undefined, lessons }]);
    expect(chaptersOf(lessons, [milestone('one', ['A1', 'A3'])])).toEqual([{ milestone: undefined, lessons }]);
  });

  it.each([DIGITAL_INTRO, ELECTRICAL])('cut $id into its milestones', (subject) => {
    const chapters = chaptersOf(subject.worksheets, subject.milestones);
    expect(chapters.map((c) => c.milestone?.id)).toEqual(subject.milestones.map((m) => m.id));
  });

  it('open the one the path goes on in, else the first not finished', () => {
    const chapters = chaptersOf(lessons, [milestone('one', ['A1', 'A2']), milestone('two', ['A3', 'A4', 'A5'])]);
    expect(openChapter(chapters, new Set(), [{ kind: 'next', lesson: 'a4' }])).toBe(1);
    expect(openChapter(chapters, new Set(), [{ kind: 'repeat', lesson: 'a4', missed: [] }])).toBe(0);
    expect(openChapter(chapters, new Set(['A1', 'A2']), [])).toBe(1);
    expect(openChapter(chapters, new Set(['A1', 'A2', 'A3', 'A4', 'A5']), [])).toBe(-1);
  });
});
