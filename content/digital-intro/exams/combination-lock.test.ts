import { makeExam } from '@app/worksheet/sheet';
import { examWaitsFor } from '@app/worksheet/families';
import { describe, expect, it } from 'vitest';
import type { Check } from '@sdk/model';
import { WORKSHEETS } from '../subject';
import { COMBINATION_LOCK } from './combination-lock';

const SEEDS = Array.from({ length: 10 }, (_, k) => `lock-${k}`);

describe('Zahlenschloss', () => {
  it('has the parts a) to c), from the families it names', () => {
    const exam = makeExam(COMBINATION_LOCK, '1');
    expect(exam.parts.map((p) => p.letter)).toEqual(['a', 'b', 'c']);
    expect(exam.parts.map((p) => p.worksheet.family)).toEqual(COMBINATION_LOCK.families);
    expect(examWaitsFor(COMBINATION_LOCK.families, new Set(), WORKSHEETS)).toEqual(COMBINATION_LOCK.families);
  });

  it('works on one function with the six don’t cares in every part, its table not cyclic', () => {
    for (const seed of SEEDS) {
      const checks = makeExam(COMBINATION_LOCK, seed).parts.flatMap((p) => p.worksheet.parts.flatMap((part) => part.stations).map((s) => s.check));
      const functions = checks.flatMap((c) => ('function' in c ? [(c as Check<'kvFill'>).function.values.join('')] : []));
      expect(new Set(functions).size, seed).toBe(1);
      expect(functions[0].slice(10), seed).toBe('------');
      expect(checks.some((c) => c.type === 'terms' && (c as Check<'terms'>).asked === 'essentials'), seed).toBe(true);
    }
  });

  it('draws the same exam from the same seed', () => {
    expect(makeExam(COMBINATION_LOCK, 'same')).toEqual(makeExam(COMBINATION_LOCK, 'same'));
  });
});
