import { makeExam } from '@app/worksheet/sheet';
import { examWaitsFor } from '@app/worksheet/families';
import { describe, expect, it } from 'vitest';
import type { Check } from '@sdk/model';
import { WORKSHEETS } from '../subject';
import { GREENHOUSE } from './greenhouse';

const SEEDS = Array.from({ length: 10 }, (_, k) => `greenhouse-${k}`);

describe('Gewächshaus', () => {
  it('has the parts a) to c), from the families it names', () => {
    const exam = makeExam(GREENHOUSE, '1');
    expect(exam.parts.map((p) => p.letter)).toEqual(['a', 'b', 'c']);
    expect(exam.parts.map((p) => p.worksheet.family)).toEqual(GREENHOUSE.families);
    expect(examWaitsFor(GREENHOUSE.families, new Set(), WORKSHEETS)).toEqual(GREENHOUSE.families);
  });

  it('builds one rule in every part', () => {
    for (const seed of SEEDS) {
      const functions = makeExam(GREENHOUSE, seed).parts.flatMap((p) =>
        p.worksheet.parts.flatMap((part) => part.stations).flatMap((s) => ('function' in s.check ? [(s.check as Check<'truthTable'>).function.values.join('')] : [])),
      );
      expect(new Set(functions).size, seed).toBe(1);
    }
  });

  it('draws the same exam from the same seed', () => {
    expect(makeExam(GREENHOUSE, 'same')).toEqual(makeExam(GREENHOUSE, 'same'));
  });
});
