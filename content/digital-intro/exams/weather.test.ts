import { makeExam } from '@app/worksheet/sheet';
import { examWaitsFor } from '@app/worksheet/families';
import { describe, expect, it } from 'vitest';
import type { Check } from '@sdk/model';
import { WORKSHEETS } from '../subject';
import { WEATHER } from './weather';

const SEEDS = Array.from({ length: 10 }, (_, k) => `weather-${k}`);
const checks = (seed: string) => makeExam(WEATHER, seed).parts.map((p) => p.worksheet.parts.flatMap((part) => part.stations).map((s) => s.check));

describe('Wetterstation', () => {
  it('has the parts a) to c), from the families it names', () => {
    const exam = makeExam(WEATHER, '1');
    expect(exam.parts.map((p) => p.letter)).toEqual(['a', 'b', 'c']);
    expect(exam.parts.map((p) => p.worksheet.family)).toEqual(WEATHER.families);
    expect(examWaitsFor(WEATHER.families, new Set(), WORKSHEETS)).toEqual(WEATHER.families);
  });

  it('reads in b) the byte of a), and adds to that value in c)', () => {
    for (const seed of SEEDS) {
      const [[byte], [read], [row]] = checks(seed) as [[Check<'number'>], [Check<'number'>], [Check<'bitRow'>, ...unknown[]]];
      const value = Number(read.value);
      expect(value, seed).toBeLessThan(0);
      expect(Number(byte.value), seed).toBe(value & 0xff);
      expect(read.from!.digits, seed).toBe((value & 0xff).toString(2).padStart(8, '0'));
      expect(row.a, seed).toBe(read.from!.digits);
    }
  });

  it('draws the same exam from the same seed', () => {
    expect(makeExam(WEATHER, 'same')).toEqual(makeExam(WEATHER, 'same'));
  });
});
