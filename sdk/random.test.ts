import { describe, expect, it } from 'vitest';
import { newSeed, Random } from '@sdk/random';

const draws = (seed: string, n = 20) => {
  const random = new Random(seed);
  return Array.from({ length: n }, () => random.next());
};

describe('Random', () => {
  it('draws the same numbers from the same seed, others from another', () => {
    expect(draws('abc')).toEqual(draws('abc'));
    expect(draws('abc')).not.toEqual(draws('abd'));
  });

  it('stays in its ranges', () => {
    const random = new Random('range');
    for (let k = 0; k < 1000; k++) {
      const x = random.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      const n = random.int(3, 5);
      expect([3, 4, 5]).toContain(n);
    }
  });

  it('reaches every value of a small range and every item', () => {
    const random = new Random('all');
    const seen = new Set(Array.from({ length: 200 }, () => random.int(1, 6)));
    expect(seen.size).toBe(6);
    const picked = new Set(Array.from({ length: 200 }, () => random.pick(['a', 'b', 'c'])));
    expect(picked.size).toBe(3);
  });

  it('shuffles without losing anything', () => {
    const list = [1, 2, 3, 4, 5, 6, 7];
    const shuffled = new Random('mix').shuffle(list);
    expect([...shuffled].sort()).toEqual(list);
    expect(list).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('makes seeds of six characters at most', () => {
    expect(newSeed()).toMatch(/^[0-9a-z]{1,6}$/);
  });
});
