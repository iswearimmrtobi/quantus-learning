import { describe, expect, it } from 'vitest';
import { AIDS_OFF, AIDS_ON, aidsOf, DEFAULTS, migrate } from './settings';

const defaults = { language: 'de', theme: 'system', level: 2 as const, custom: null, game: true, teacher: false, debug: false, freeOrder: true };

describe('levels', () => {
  it('draws all aids on level 1, none above, unless set by hand', () => {
    expect(aidsOf({ level: 1, custom: null })).toEqual(AIDS_ON);
    expect(aidsOf({ level: 3, custom: null })).toEqual(AIDS_OFF);
    const custom = { ...AIDS_OFF, loops: true };
    expect(aidsOf({ level: 1, custom })).toEqual(custom);
  });

  it('migrates the aids saved before the levels', () => {
    expect(migrate({ aids: AIDS_ON }, defaults)).toMatchObject({ level: 1, custom: null });
    expect(migrate({ aids: AIDS_OFF }, defaults)).toMatchObject({ level: 2, custom: null });
    const some = { ...AIDS_OFF, junctions: true };
    expect(migrate({ aids: some }, defaults)).toMatchObject({ level: 2, custom: some });
    expect(migrate({ language: 'en' }, defaults)).toEqual({ ...defaults, language: 'en' });
    expect(migrate({ level: 4, custom: null }, defaults)).toMatchObject({ level: 4, custom: null });
    expect(migrate({ startView: 'list' }, defaults)).toEqual(defaults);
    expect(migrate({ level: 7 as never }, defaults).level).toBe(2);
  });
});

describe('defaults', () => {
  it('start with the test tools off', () => {
    expect(DEFAULTS.debug).toBe(false);
  });
});
