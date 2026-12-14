import { beforeAll, describe, expect, it } from 'vitest';
import { answerKey, examAnswerKey } from './answerKey';
import { loadEngineForTests } from '../test/engine';
import { makeExam, makeSheet } from '../worksheet/sheet';
import { counted, layOut, slotsOf, viewOf } from '../worksheet/state';
import { ELECTRICAL } from '../../content/electrical/subject';
import { MATHS } from '../../content/maths/subject';

beforeAll(loadEngineForTests);

const SEED = 'key';

describe('answer key', () => {
  describe.each([ELECTRICAL, MATHS].flatMap((subject) => subject.worksheets.map((lesson) => [`${subject.id} ${lesson.family}`, lesson] as const)))('%s', (_, lesson) => {
    it.each([1, 4] as const)('names a row per station on level %i, with a value for every value station', async (level) => {
      const sheet = makeSheet(lesson, SEED);
      const rows = await answerKey(sheet, level, 'de');
      const slots = counted(slotsOf(layOut(sheet, 'desktop', viewOf(level))));
      expect(rows.map((row) => row.number)).toEqual(slots.map((slot) => slot.number));
      slots.forEach((slot, k) => {
        if (slot.station!.check.type === 'value') expect(rows[k].value, `${slot.id}`).toBeTruthy();
        expect(rows[k].solution).toEqual(slot.station!.solution);
        const { check } = slot.station!;
        if (check.type === 'choice') expect(rows[k].items).toEqual(check.options.filter((o) => o.right).map((o) => o.text));
      });
    });
  });

  it.each(ELECTRICAL.exams.map((exam) => [exam.id, exam] as const))('keys exam %s part by part', async (_, generator) => {
    const exam = makeExam(generator, SEED);
    const parts = await examAnswerKey(exam, 4, 'en');
    expect(parts.map((part) => part.letter)).toEqual(exam.parts.map((part) => part.letter));
    for (const part of parts) expect(part.rows.length).toBeGreaterThan(0);
  });
});
