import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { WorksheetGenerator } from '@sdk/model';
import type { Subject } from '@sdk/subject';
import { SHARED_INTRODUCTION } from '../einfuehrung';
import { fingerprint } from '../worksheet/fingerprint';
import { makeExam, makeSheet } from '../worksheet/sheet';
import { lessonsOf } from '../subjects';
import { mergePorted } from '../packs/mixed';
import { CONTENT, YAML_SUBJECTS } from './yaml-packs';

/**
 * The tasks the seeds give, as fingerprints, kept per pack in content/<subject>/fingerprints.json
 * (the app's shared Einführung in src/einfuehrung/fingerprints.json), for packs of either format:
 * a lesson or exam whose task changes fails here until the change is accepted with
 * `npm run fingerprints`, so no task changes by accident under a link a course already uses.
 * Wording is not part of a fingerprint.
 */
const SEEDS = ['1', '2', '3', 'a', 'zz', 'q7x2k1', 'seed', 'test'];
const UPDATE = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.UPDATE_FINGERPRINTS === '1';
/**
 * The packs of content/, TypeScript ones and those of the format 2 (YAML, ./yaml-packs.ts) alike;
 * one being ported as the app shows it, its YAML lessons in the TypeScript ones' place.
 */
const TYPESCRIPT = Object.values(import.meta.glob<Subject>('../../content/*/subject.ts', { eager: true, import: 'default' }));
const SUBJECTS = [
  ...TYPESCRIPT.map((subject) => {
    const ported = YAML_SUBJECTS.find((s) => s.id === subject.id);
    return ported ? mergePorted(subject, ported) : subject;
  }),
  ...YAML_SUBJECTS.filter((subject) => !TYPESCRIPT.some((s) => s.id === subject.id)),
];

/** Every task the seeds give of `lessons` and `exams`, by its link: each lesson in each variant, each exam with each part. */
function current({ lessons, exams = [] }: { lessons: readonly WorksheetGenerator[]; exams?: Subject['exams'] }): Record<string, string> {
  const prints: Record<string, string> = {};
  for (const lesson of lessons)
    for (const { id: given } of lesson.given) for (const seed of SEEDS) prints[`lesson/${lesson.id}?seed=${seed}&given=${given}`] = fingerprint(makeSheet(lesson, seed, given));
  for (const exam of exams)
    for (const seed of SEEDS) for (const part of makeExam(exam, seed).parts) prints[`exam/${exam.id}?seed=${seed}&part=${part.letter}`] = fingerprint(part.worksheet);
  return prints;
}

const RECORDS = [
  ...SUBJECTS.map((subject) => [subject.id, join(CONTENT, subject.id, 'fingerprints.json'), { lessons: [...subject.introduction, ...subject.worksheets], exams: subject.exams }] as const),
  ['the shared Einführung', join(dirname(fileURLToPath(import.meta.url)), '../einfuehrung/fingerprints.json'), { lessons: SHARED_INTRODUCTION }] as const,
];

describe.each(RECORDS)('the tasks the seeds give in %s', (_, file, tasks) => {
  it('are the ones recorded', () => {
    const now = current(tasks);
    if (UPDATE || !existsSync(file)) writeFileSync(file, `${JSON.stringify(now, Object.keys(now).sort(), 2)}\n`);
    const recorded = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>;
    const changed = Object.keys({ ...recorded, ...now }).filter((key) => recorded[key] !== now[key]);
    expect(changed, 'tasks changed; accept with `npm run fingerprints` if that was meant').toEqual([]);
  });
});

describe('a fingerprint', () => {
  const LESSONS = SUBJECTS.flatMap(lessonsOf);
  const lesson = LESSONS.find((l) => l.id === 'ohm') ?? LESSONS[0];
  const sheet = makeSheet(lesson, '1', lesson.given[0].id);

  it('ignores the wording', () => {
    const reworded = structuredClone(sheet);
    reworded.title = { en: 'Another title', de: 'Ein anderer Titel' };
    reworded.parts[0].stations[0].hints[0] = { text: { en: 'Think again.', de: 'Denk nochmal.' } };
    reworded.parts[0].stations[0].solution = { en: 'So.', de: 'So.' };
    expect(fingerprint(reworded)).toBe(fingerprint(sheet));
  });

  it('changes with the task', () => {
    const changed = structuredClone(sheet);
    changed.parts[0].stations[0].id = 'another';
    expect(fingerprint(changed)).not.toBe(fingerprint(sheet));
  });
});
