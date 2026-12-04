import { describe, expect, it } from 'vitest';
import { sheetOf } from './sheet';
import { ELECTRICAL } from '../../content/electrical/subject';

describe('sheetOf', () => {
  it('draws another sheet when the variant drawn is named, so a link names a variant only when one is chosen', () => {
    const lesson = ELECTRICAL.worksheets.find((w) => w.given.length > 1)!;
    const seeds = Array.from({ length: 20 }, (_, n) => `s${n}`);
    const differs = seeds.some((seed) => {
      const drawn = sheetOf(lesson, seed);
      return JSON.stringify(sheetOf(lesson, seed, drawn.given).worksheet) !== JSON.stringify(drawn.worksheet);
    });
    expect(differs).toBe(true);
  });
});
