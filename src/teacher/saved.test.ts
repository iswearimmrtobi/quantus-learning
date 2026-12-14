import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadSaved, SAVED_KEPT, withSaved, type SavedLink } from './saved';

const link = (name: string, saved: number): SavedLink => ({
  name,
  saved,
  title: 'Ohm',
  links: 'https://learn.example/#/electrical/lesson/ohm?seed=1&level=2',
  form: { subject: 'electrical', choice: 'lesson:ohm', given: '', level: 2, aids: null, seed: '1', families: null, classSet: null },
});

afterEach(() => vi.unstubAllGlobals());

describe('saved links', () => {
  it('puts the newest first, and one of the same name gives way', () => {
    const list = withSaved(withSaved([], link('10b HA 1', 1)), link('10b HA 2', 2));
    expect(list.map((l) => l.name)).toEqual(['10b HA 2', '10b HA 1']);
    expect(withSaved(list, link('10b HA 1', 3)).map((l) => [l.name, l.saved])).toEqual([['10b HA 1', 3], ['10b HA 2', 2]]);
  });

  it('keeps the newest only', () => {
    let list: SavedLink[] = [];
    for (let k = 0; k < SAVED_KEPT + 5; k++) list = withSaved(list, link(`n${k}`, k));
    expect(list).toHaveLength(SAVED_KEPT);
    expect(list[0].name).toBe(`n${SAVED_KEPT + 4}`);
  });

  it('reads what was stored, and nothing from something else', () => {
    const stored = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => stored.set(k, v) });
    expect(loadSaved()).toEqual([]);
    stored.set('quantus-learning.teacher-links', JSON.stringify([link('a', 1), { name: 'broken' }, link('b', 2)]));
    expect(loadSaved().map((l) => l.name)).toEqual(['a', 'b']);
    stored.set('quantus-learning.teacher-links', '{not json');
    expect(loadSaved()).toEqual([]);
  });
});
