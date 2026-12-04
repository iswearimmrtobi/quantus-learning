import { describe, expect, it } from 'vitest';
import { RESERVED_NAMES } from './route';
import { lessonsOf, NO_SUBJECT, shownSubjects, subjectOf } from './subjects';
import { ELECTRICAL } from '../content/electrical/subject';

const SUBJECTS = [ELECTRICAL];

describe('subjects', () => {
  it('have ids of their own, none of them a tab of the start page', () => {
    const ids = SUBJECTS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(RESERVED_NAMES).not.toContain(id);
  });

  it('give each of their lessons and exams an id of its own', () => {
    for (const subject of SUBJECTS) {
      const lessons = lessonsOf(subject).map((l) => l.id);
      expect(new Set(lessons).size, subject.id).toBe(lessons.length);
      const exams = subject.exams.map((e) => e.id);
      expect(new Set(exams).size, subject.id).toBe(exams.length);
    }
  });

  it('name each of the four levels and what it asks', () => {
    // In the subject's languages: src/test/languages.test.ts.
    for (const subject of SUBJECTS) expect(subject.levels, subject.id).toHaveLength(4);
  });
});

describe('a subject still being made (debugOnly)', () => {
  const pilot = { ...NO_SUBJECT, id: 'maths', debugOnly: true };
  it('is shown only with the test tools on', () => {
    expect(shownSubjects([ELECTRICAL, pilot], false).map((s) => s.id)).toEqual(['electrical']);
    expect(shownSubjects([ELECTRICAL, pilot], true).map((s) => s.id)).toEqual(['electrical', 'maths']);
  });
  it('opens the start page from a link without them', () => {
    expect(subjectOf(shownSubjects([ELECTRICAL, pilot], false), 'maths').id).toBe('electrical');
  });
});
