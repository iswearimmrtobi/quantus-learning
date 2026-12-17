import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSplit, saveSplit, SPLIT_MAX, SPLIT_MIN } from './split';

describe('the split between figure and stations', () => {
  beforeEach(() => {
    const items = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => items.set(k, v) });
  });

  it('is remembered per subject', () => {
    expect(loadSplit('electrical')).toBeUndefined();
    saveSplit('electrical', 0.5);
    saveSplit('maths', 0.3);
    expect(loadSplit('electrical')).toBe(0.5);
    expect(loadSplit('maths')).toBe(0.3);
    saveSplit('electrical', undefined);
    expect(loadSplit('electrical')).toBeUndefined();
    expect(loadSplit('maths')).toBe(0.3);
  });

  it('stays within its bounds', () => {
    saveSplit('electrical', 0.05);
    expect(loadSplit('electrical')).toBe(SPLIT_MIN);
    saveSplit('electrical', 2);
    expect(loadSplit('electrical')).toBe(SPLIT_MAX);
  });

  it('falls back to the default on broken storage', () => {
    localStorage.setItem('quantus-learning.split', 'not json');
    expect(loadSplit('electrical')).toBeUndefined();
    localStorage.setItem('quantus-learning.split', '{"electrical":"wide"}');
    expect(loadSplit('electrical')).toBeUndefined();
  });
});
