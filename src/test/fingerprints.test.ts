import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { EXAMS } from '../../content/electrical/exams/index';
import { fingerprint } from '../worksheet/fingerprint';
import { makeExam, makeSheet } from '../worksheet/sheet';
import { LESSONS } from '../../content/electrical/subject';

/**
 * The tasks the seeds give, as fingerprints, kept in fingerprints.json: a lesson or exam whose task
 * changes fails here until the change is accepted with `npm run fingerprints`, so no task changes
 * by accident under a link a course already uses. Wording is not part of a fingerprint.
 */
const FILE = join(dirname(fileURLToPath(import.meta.url)), 'fingerprints.json');
const SEEDS = ['1', '2', '3', 'a', 'zz', 'q7x2k1', 'seed', 'test'];
const UPDATE = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.UPDATE_FINGERPRINTS === '1';

/** Every task the seeds give, by its link: each lesson in each variant, each exam with each part. */
function current(): Record<string, string> {
  const prints: Record<string, string> = {};
  for (const lesson of LESSONS)
    for (const { id: given } of lesson.given) for (const seed of SEEDS) prints[`lesson/${lesson.id}?seed=${seed}&given=${given}`] = fingerprint(makeSheet(lesson, seed, given));
  for (const exam of EXAMS)
    for (const seed of SEEDS) for (const part of makeExam(exam, seed).parts) prints[`exam/${exam.id}?seed=${seed}&part=${part.letter}`] = fingerprint(part.worksheet);
  return prints;
}

describe('the tasks the seeds give', () => {
  it('are the ones recorded', () => {
    const now = current();
    if (UPDATE || !existsSync(FILE)) writeFileSync(FILE, `${JSON.stringify(now, Object.keys(now).sort(), 2)}\n`);
    const recorded = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, string>;
    const changed = Object.keys({ ...recorded, ...now }).filter((key) => recorded[key] !== now[key]);
    expect(changed, 'tasks changed; accept with `npm run fingerprints` if that was meant').toEqual([]);
  });
});

describe('a fingerprint', () => {
  const sheet = makeSheet(LESSONS.find((l) => l.id === 'ohm') ?? LESSONS[0], '1', LESSONS[0].given[0].id);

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
