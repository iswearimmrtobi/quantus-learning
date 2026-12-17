import { beforeAll, describe, expect, it } from 'vitest';
import type { ExamGenerator } from '@sdk/exam';
import { languagesOf, type Subject } from '@sdk/subject';
import type { Worksheet, WorksheetGenerator } from '../worksheet/model';
import { makeExam, makeSheet } from '../worksheet/sheet';
import { loadEngineForTests } from './engine';
import { familyTests, SEEDS, sheetChecks } from './family-tests';
import { expectLanguages } from './languages';
import { yamlPacksIn, YAML_SUBJECTS } from './yaml-packs';

/**
 * The one generic test over every lesson and exam of the format 2 (design/platform-v2.md, "What
 * moves where"): a YAML pack has no tests of its own. Each pack of content/ builds (its schema,
 * keys, links and LaTeX, as `npm run packs` checks them); each lesson draws for the 8 seeds in
 * every variant with every key it uses, solves against the engine with its answers in range
 * (`familyTests`, its fingerprints included); each exam draws its parts, each a sheet that holds
 * what every sheet must.
 */
beforeAll(loadEngineForTests);

/** What drawing `draw` throws, or undefined. */
function failure(draw: () => unknown): string | undefined {
  try {
    draw();
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** Every link of `lesson` whose sheet fails to draw, with why. */
const undrawn = (lesson: WorksheetGenerator) =>
  lesson.given.flatMap(({ id }) => SEEDS.flatMap((seed) => failure(() => makeSheet(lesson, seed, id)) ?? []).map((why) => `${lesson.id} given ${id}: ${why}`)).slice(0, 1);

/** Every seed of `exam` that fails to draw, with why. */
const undrawnExam = (exam: ExamGenerator) => SEEDS.flatMap((seed) => failure(() => makeExam(exam, seed)) ?? []).map((why) => `${exam.id}: ${why}`).slice(0, 1);

it('finds every pack of the format 2 in content/, each built without errors', () => {
  expect(YAML_SUBJECTS.map((s) => s.id)).toEqual(yamlPacksIn());
});

describe.each(YAML_SUBJECTS.map((subject) => [subject.id, subject] as const))('the pack %s', (_, subject: Subject) => {
  it('lists one lesson per family, each after the families it builds on', () => {
    const families = subject.worksheets.map((w) => w.family);
    expect(new Set(families).size).toBe(families.length);
    for (const [k, family] of families.entries())
      for (const before of subject.buildsOn[family] ?? []) if (families.includes(before)) expect(families.indexOf(before), `${before} before ${family}`).toBeLessThan(k);
  });

  // A lesson that cannot be drawn fails once, saying why; the others get every test.
  const lessons = [...subject.introduction, ...subject.worksheets];
  const failing = lessons.map(undrawn);
  it('draws every lesson for every seed in every variant', () => expect(failing.flat(), failing.flat().join('\n')).toEqual([]));
  for (const [k, lesson] of lessons.entries()) if (!failing[k].length) familyTests(lesson);

  const failed = subject.exams.map(undrawnExam);
  it('draws every exam for every seed', () => expect(failed.flat(), failed.flat().join('\n')).toEqual([]));
  const exams = subject.exams.filter((_, k) => !failed[k].length);
  describe.each(exams.map((exam) => [exam.id, exam] as const))('exam %s', (id, exam) => {
    it('draws the same exam from the same seed, in its languages', () => {
      for (const seed of SEEDS) {
        expect(JSON.stringify(makeExam(exam, seed)), seed).toBe(JSON.stringify(makeExam(exam, seed)));
        expectLanguages(makeExam(exam, seed), languagesOf(subject, exam), `exam ${id}?seed=${seed}`);
      }
    });
    const parts = SEEDS.flatMap((seed) => makeExam(exam, seed).parts.map((part) => [`?seed=${seed} ${part.letter})`, part.worksheet] as const));
    describe.each(parts)('%s', (_, worksheet: Worksheet) => sheetChecks(worksheet));
  });
});
