import { describe, expect, it } from 'vitest';
import { checkEquation } from '@app/check';
import { learningPath } from '@app/worksheet/path';
import { EMPTY_PROGRESS } from '@app/progress';
import { introductionOf } from '@app/subjects';
import { familyTests } from '@app/test/family-tests';
import { layOut, slotsOf, viewOf } from '@app/worksheet/state';
import { makeSheet } from '@app/worksheet/sheet';
import type { Subject } from '@sdk/subject';
import { FIRST_STEPS, SHARED_INTRODUCTION, TYPING_LESSON } from '.';

const SUBJECTS = Object.values(import.meta.glob<Subject>('../../content/*/subject.ts', { eager: true, import: 'default' }));

familyTests(FIRST_STEPS);
familyTests(TYPING_LESSON);

describe('the shared Einführung', () => {
  it('comes first in every subject, T1 then T2, and no pack uses its ids', () => {
    for (const subject of SUBJECTS) {
      expect(introductionOf(subject).slice(0, 2), subject.id).toEqual(SHARED_INTRODUCTION);
      const own = [...subject.introduction, ...subject.worksheets].map((l) => l.id);
      for (const lesson of SHARED_INTRODUCTION) expect(own, subject.id).not.toContain(lesson.id);
    }
    expect(SHARED_INTRODUCTION.map((l) => l.family)).toEqual(['T1', 'T2']);
  });

  it('needs no figure', () => {
    for (const lesson of SHARED_INTRODUCTION) expect(makeSheet(lesson, 'x', 'any').figure, lesson.id).toBeUndefined();
  });

  it('is what the path suggests first while nothing is done, and not once a family is', () => {
    for (const subject of SUBJECTS) {
      expect(learningPath(EMPTY_PROGRESS, [...introductionOf(subject), ...subject.worksheets], subject.buildsOn)[0]).toEqual({ kind: 'next', lesson: FIRST_STEPS.id });
      if (subject.worksheets.length) expect(learningPath(EMPTY_PROGRESS, subject.worksheets, subject.buildsOn)[0]).toEqual({ kind: 'next', lesson: subject.worksheets[0].id });
    }
  });
});

describe('T1 First steps', () => {
  it('shows at level 1, whatever the setting', () => expect(makeSheet(FIRST_STEPS, 'x', 'any').level).toBe(1));

  it('costs less than the note, in whole cents', () => {
    for (let k = 0; k < 40; k++) {
      const station = makeSheet(FIRST_STEPS, `t1-${k}`, 'any').parts[1].stations[0];
      if (station.check.type !== 'value') throw new Error('No value station.');
      const cost = Number(station.check.expected);
      expect(cost).toBeGreaterThan(0);
      expect(cost).toBeLessThan(10);
      expect(Math.round(cost * 100) / 100).toBe(cost);
    }
  });
});

describe('T2 Typing lines and formulas', () => {
  it('asks Gegeben as typed lines and Gesucht, at its level 2', () => {
    const worksheet = makeSheet(TYPING_LESSON, 'x', 'any');
    expect(worksheet.level).toBe(2);
    const kinds = slotsOf(layOut(worksheet, 'desktop', viewOf(2))).map((slot) => slot.station?.check.type);
    expect(kinds).toEqual(['given', 'asked', 'equation', 'value', 'value']);
  });

  it('takes the formula in other forms that are right', async () => {
    const station = makeSheet(TYPING_LESSON, 'x', 'any').parts[1].stations[0];
    if (station.check.type !== 'equation') throw new Error('No A9 station.');
    const context = { elements: [], solution: null };
    for (const typed of ['v = \\frac{s}{t_1 + t_2}', 's = v\\cdot(t_1+t_2)', 'v\\cdot t_1 + v\\cdot t_2 = s'])
      expect(await checkEquation(station.check, typed, context), typed).toMatchObject({ kind: 'right' });
    expect(await checkEquation(station.check, 'v = \\frac{s}{t_1}', context)).not.toMatchObject({ kind: 'right' });
  });
});
