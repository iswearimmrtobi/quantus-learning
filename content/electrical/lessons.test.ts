import { makeExam, makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { ELECTRICAL, INTRODUCTION, LESSONS, WORKSHEETS } from './subject';
import { EXAMS } from './exams/index';
import { SEEDS, sheetChecks } from '@app/test/family-tests';
import { loadEngineForTests } from '@app/test/engine';
import { introductionOf, lessonsOf } from '@app/subjects';

beforeAll(loadEngineForTests);

/**
 * The Einführung drawn from the seeds, in every variant, and every part of every exam: each holds
 * what every sheet must (`sheetChecks`). The families run the same through `familyTests`.
 */
const DRAWN = [
  ...INTRODUCTION.flatMap((g) => g.given.flatMap((v) => SEEDS.map((seed) => [`${g.id} ?seed=${seed}&given=${v.id}`, makeSheet(g, seed, v.id)] as const))),
  ...EXAMS.flatMap((e) => SEEDS.flatMap((seed) => makeExam(e, seed).parts.map((p) => [`exam ${e.id} ?seed=${seed} ${p.letter})`, p.worksheet] as const))),
];

describe.each(DRAWN)('%s', (_, worksheet) => sheetChecks(worksheet));

it('lists one worksheet per family, each after the families it builds on', () => {
  const families = WORKSHEETS.map((w) => w.family);
  expect(new Set(families).size).toBe(families.length);
  for (const [k, family] of families.entries())
    for (const before of ELECTRICAL.buildsOn[family] ?? []) if (families.includes(before)) expect(families.indexOf(before), `${before} before ${family}`).toBeLessThan(k);
});

it('lists the Einführung in its order, after the shared T1 and T2, with ids of its own', () => {
  const introduction = introductionOf(ELECTRICAL);
  expect(introduction.map((w) => w.family)).toEqual(introduction.map((_, k) => `T${k + 1}`));
  expect(INTRODUCTION[0].family).toBe('T3');
  const lessons = lessonsOf(ELECTRICAL);
  expect(lessons).toEqual(expect.arrayContaining(LESSONS));
  expect(new Set(lessons.map((w) => w.id)).size).toBe(lessons.length);
});

describe.each(INTRODUCTION.map((g) => [g.id, g] as const))('%s, drawn', (_, generator) => {
  it('draws the same task from the same seed', () => {
    for (const { id } of generator.given)
      for (const seed of SEEDS) expect(JSON.stringify(makeSheet(generator, seed, id)), seed).toBe(JSON.stringify(makeSheet(generator, seed, id)));
  });

  it('names every variant of what is given once, in plain text', () => {
    expect(generator.given.length).toBeGreaterThan(0);
    expect(new Set(generator.given.map((v) => v.id)).size).toBe(generator.given.length);
    // A select shows plain text: no LaTeX in a variant's name.
    for (const { label } of generator.given) expect(Object.values(label).join(' ')).not.toContain('$');
  });
});

it('says in one line what each lesson of the Einführung teaches', () => {
  for (const lesson of INTRODUCTION) for (const summary of Object.values(lesson.summary)) expect(summary.length, lesson.id).toBeLessThanOrEqual(100);
});

it('runs the family tests for every family', () => {
  const tests = import.meta.glob<string>('./*/generator.test.ts', { query: '?raw', eager: true, import: 'default' });
  const generators = Object.keys(import.meta.glob('./*/generator.ts'));
  for (const generator of generators) expect(tests[generator.replace('.ts', '.test.ts')] ?? '', generator).toContain('familyTests(');
});
