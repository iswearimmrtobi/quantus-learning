import { describe, expect, it } from 'vitest';
import { START_TABS } from './route';
import { lessonsOf, SUBJECTS } from './subjects';

describe('subjects', () => {
  it('have ids of their own, none of them a tab of the start page', () => {
    const ids = SUBJECTS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(START_TABS).not.toContain(id);
  });

  it('give each of their lessons and exams an id of its own', () => {
    for (const subject of SUBJECTS) {
      const lessons = lessonsOf(subject).map((l) => l.id);
      expect(new Set(lessons).size, subject.id).toBe(lessons.length);
      const exams = subject.exams.map((e) => e.id);
      expect(new Set(exams).size, subject.id).toBe(exams.length);
    }
  });
});
