import { describe, expect, it } from 'vitest';
import { ELECTRICAL } from '../../content/electrical/subject';
import { MATHS } from '../../content/maths/subject';
import { fingerprint } from '../worksheet/fingerprint';
import { makeExam, sheetOf } from '../worksheet/sheet';
import { layOut, slotsOf, viewOf } from '../worksheet/state';
import { decodeResult, encodeResult, type Result, type StationResult } from './resultCode';
import { groupCsv, groupResults, hardest, remake, stationSummaries } from './results';

const SUBJECTS = [ELECTRICAL, MATHS];
const lesson = ELECTRICAL.worksheets.find((w) => w.family === 'B1')!;

/** A learner's result on `lesson` with `seed` on level 2, each station as `status` says. */
function lessonResult(seed: string, name: string, stations: (n: number) => StationResult): Result {
  // As a class set gives it: one variant for every group.
  const given = lesson.given[0].id;
  const { worksheet } = sheetOf(lesson, seed, given);
  const count = slotsOf(layOut(worksheet, 'desktop', viewOf(2))).length;
  return {
    task: { kind: 'lesson', subject: 'electrical', id: lesson.id, seed, given, level: 2, fingerprint: fingerprint(worksheet) },
    name,
    seconds: 300,
    stations: Array.from({ length: count }, (_, k) => stations(k)),
  };
}
const found = (result: Result) => decodeResult(encodeResult(result))!;
const solved = { status: 'solved' as const, tries: 0, hints: 0, warnings: 0 };

describe('the results page', () => {
  it('makes the task of a result again, with its stations\' titles, and nothing for a subject not loaded', () => {
    const result = lessonResult('9a-A', 'Ada', () => solved);
    const remade = remake(result.task, SUBJECTS)!;
    expect(remade.fingerprint).toBe(result.task.fingerprint);
    expect(remade.stations).toHaveLength(result.stations!.length);
    expect(remake({ ...result.task, subject: 'gone' }, SUBJECTS)).toBeNull();
    expect(remake({ ...result.task, id: 'gone' }, SUBJECTS)).toBeNull();
  });

  it('makes an exam again, with what each part can give', () => {
    const generator = ELECTRICAL.exams[0];
    const exam = makeExam(generator, 'e');
    const remade = remake({ kind: 'exam', subject: 'electrical', id: generator.id, seed: 'e', level: 4 }, SUBJECTS)!;
    expect(remade.parts!.map((p) => p.letter)).toEqual(exam.parts.map((p) => p.letter));
    expect(remade.parts!.every((p) => p.max > 0)).toBe(true);
  });

  it('puts results apart that drew another variant', () => {
    const several = ELECTRICAL.worksheets.find((w) => w.given.length > 1)!;
    const seeds = ['1', '2', '3', '4', '5', '6', '7', '8'];
    const drawn = seeds.map((seed) => sheetOf(several, seed).given);
    const [one, other] = [seeds[0], seeds[drawn.findIndex((g) => g !== drawn[0])]];
    const results = [one, other].map((seed) => {
      const { worksheet } = sheetOf(several, seed);
      const count = slotsOf(layOut(worksheet, 'desktop', viewOf(2))).length;
      return found({ task: { kind: 'lesson', subject: 'electrical', id: several.id, seed, level: 2 }, stations: Array.from({ length: count }, () => solved) });
    });
    const groups = groupResults(results, SUBJECTS);
    expect(groups).toHaveLength(2);
    expect(groups.map((g) => g.remade!.variant)).toEqual([drawn[0], drawn[seeds.indexOf(other)]].map((id) => several.given.find((v) => v.id === id)!.label));
  });

  it('puts the groups of a class set in one table, and another level in another', () => {
    const a = found(lessonResult('9a-A', 'Ada', () => solved));
    const b = found(lessonResult('9a-B', 'Bea', () => solved));
    const other = found({ ...lessonResult('9a-C', 'Cem', () => solved), task: { ...lessonResult('9a-C', 'Cem', () => solved).task, level: 3 } });
    const groups = groupResults([a, b, other], SUBJECTS);
    expect(groups.map((g) => g.rows.map((r) => r.found.result.name))).toEqual([['Ada', 'Bea'], ['Cem']]);
  });

  it('marks a result whose task has changed since', () => {
    const changed = lessonResult('9a-A', 'Ada', () => solved);
    changed.task.fingerprint = 'old';
    const [group] = groupResults([found(lessonResult('9a-B', 'Bea', () => solved)), found(changed)], SUBJECTS);
    expect(group.rows.map((r) => r.changed)).toEqual([false, true]);
  });

  it('sums each station up and names the hardest', () => {
    const rows = [
      lessonResult('s1', 'Ada', (k) => (k === 1 ? { status: 'shown', tries: 3, hints: 3, warnings: 0 } : solved)),
      lessonResult('s2', 'Bea', (k) => (k === 1 ? { status: 'solved', tries: 2, hints: 1, warnings: 0 } : k === 2 ? { status: 'solved', tries: 1, hints: 0, warnings: 0 } : solved)),
    ].map(found);
    const [group] = groupResults(rows, SUBJECTS);
    const summaries = stationSummaries(group);
    expect(summaries[1]).toEqual({ solved: 1, shown: 1, tries: 2.5, hints: 2 });
    expect(summaries[0]).toEqual({ solved: 2, shown: 0, tries: 0, hints: 0 });
    // Station 3 took half a try on average: not hard.
    expect(hardest(summaries, 2)).toEqual([1]);
    expect(hardest([{ solved: 2, shown: 0, tries: 1, hints: 0.5 }, { solved: 1, shown: 0, tries: 0, hints: 0 }], 2)).toEqual([1, 0]);
  });

  it('writes a group as CSV for a spreadsheet', () => {
    const rows = [found(lessonResult('s1', 'Müller; Ada', () => solved))];
    const [group] = groupResults(rows, SUBJECTS);
    const [head, line] = groupCsv(group, (status) => status).split('\n');
    expect(head.split(';').slice(0, 6)).toEqual(['name', 'seed', 'intact', 'mode', 'seconds', '1']);
    expect(line.startsWith('"Müller; Ada";s1;yes;learner;300;solved (0/0)')).toBe(true);
    expect(line.endsWith(`;${rows[0].result.stations!.length}`)).toBe(true);
  });
});
