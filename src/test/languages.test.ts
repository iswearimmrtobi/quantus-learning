import { describe, expect, it } from 'vitest';
import { languagesOf, type Subject } from '@sdk/subject';
import { lessonsOf } from '../subjects';
import { makeExam, makeSheet } from '../worksheet/sheet';
import { expectLanguages, textsIn } from './languages';

/**
 * Lessons are written in one language or both (`languages`, the subject's unless the lesson says
 * otherwise): every text of every pack has each of its lesson's languages. The app's own texts
 * (locales/) need both, which src/locales.test.ts checks.
 */
const SUBJECTS = Object.values(import.meta.glob<Subject>('../../content/*/subject.ts', { eager: true, import: 'default' }));
const SEEDS = ['1', '2', 'a', 'zz'];

describe.each(SUBJECTS.map((subject) => [subject.id, subject] as const))('the texts of %s', (_, subject) => {
  it('are in its languages: title, intro, levels and milestones', () => {
    const { title, intro, levels, milestones } = subject;
    expectLanguages({ title, intro, levels, milestones }, languagesOf(subject), subject.id);
  });

  it.each(lessonsOf(subject).map((lesson) => [lesson.id, lesson] as const))('are in the languages of lesson %s', (id, lesson) => {
    const languages = languagesOf(subject, lesson);
    expectLanguages({ title: lesson.title, summary: lesson.summary, given: lesson.given }, languages, id);
    for (const { id: given } of lesson.given) for (const seed of SEEDS) expectLanguages(makeSheet(lesson, seed, given), languages, `${id}?seed=${seed}&given=${given}`);
  });

  it.each(subject.exams.map((exam) => [exam.id, exam] as const))('are in the languages of exam %s', (id, exam) => {
    const languages = languagesOf(subject, exam);
    expectLanguages(exam.title, languages, id);
    for (const seed of SEEDS) expectLanguages(makeExam(exam, seed), languages, `${id}?seed=${seed}`);
  });
});

describe('a lesson in one language', () => {
  it('is checked only in that one', () => {
    const sheet = { title: { de: 'Ohmsches Gesetz' }, parts: [{ title: { de: 'a)' }, hints: [{ text: { de: 'Denk an $U = R I$.' } }] }] };
    expect(textsIn(sheet)).toHaveLength(3);
    expectLanguages(sheet, ['de'], 'de only');
    expect(() => expectLanguages(sheet, ['en', 'de'], 'both')).toThrow();
  });
});
