import { describe, expect, it } from 'vitest';
import { START_TABS } from './route';
import { lessonsOf, NO_SUBJECT, shownSubjects, subjectOf } from './subjects';
import { ELECTRICAL } from '../content/electrical/subject';

const SUBJECTS = [ELECTRICAL];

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

  it('name each of the four levels and what it asks, in English and German', () => {
    for (const subject of SUBJECTS) {
      expect(subject.levels, subject.id).toHaveLength(4);
      for (const level of subject.levels)
        for (const text of [level.name, level.meaning]) {
          expect(text.en?.trim(), subject.id).toBeTruthy();
          expect(text.de?.trim(), subject.id).toBeTruthy();
        }
    }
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
