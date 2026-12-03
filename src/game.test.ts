import { describe, expect, it } from 'vitest';
import { stars } from './game';

describe('stars', () => {
  it('gives one for a worksheet finished, two for one with nothing missed, three for three such', () => {
    expect(stars(undefined)).toBe(0);
    expect(stars({ finished: 0, last: 0, missed: [], marked: true })).toBe(0);
    expect(stars({ finished: 2, last: 1, missed: ['A6'], clean: 0 })).toBe(1);
    expect(stars({ finished: 2, last: 1, missed: ['A6'], clean: 1 })).toBe(2);
    expect(stars({ finished: 5, last: 1, missed: [], clean: 3 })).toBe(3);
  });

  it('reads progress saved before worksheets with nothing missed were counted', () => {
    expect(stars({ finished: 4, last: 1, missed: [] })).toBe(2);
    expect(stars({ finished: 4, last: 1, missed: ['A10'] })).toBe(1);
  });
});
