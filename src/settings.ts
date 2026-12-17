import { useEffect, useState } from 'react';
import { SYSTEM_THEME } from '@quantus/theme';
import type { Aid, Level } from '@sdk/subject';

export type { Level };

/** The aids the editor draws, each on or off (see `Aid`). */
export type Aids = Record<Aid, boolean>;

export const LEVELS: Level[] = [1, 2, 3, 4];

export interface LearnSettings {
  language: string;
  theme: string;
  level: Level;
  /** The aids set by hand under "Anpassen"; they override the level's. */
  custom: Aids | null;
  /** Game mode: the start page as a world map with stars, points, level and badges; off, a plain list of the topics. */
  game: boolean;
  /** Teacher mode: the teachers' page in the header, links with a fixed level, solving a station or a sheet. */
  teacher: boolean;
  /** The test tools on the pages: solve a station, a sheet or an exam part, reset them. */
  debug: boolean;
  /** Whether a topic may be started before the topics it builds on are done. */
  freeOrder: boolean;
}

export const AIDS_ON: Aids = { junctions: true, currentArrows: true, voltageArrows: true, loops: true, working: true };
export const AIDS_OFF: Aids = { junctions: false, currentArrows: false, voltageArrows: false, loops: false, working: false };

/** The aids a level draws: all on the guided level, none above it. */
export const levelAids = (level: Level): Aids => (level === 1 ? AIDS_ON : AIDS_OFF);

/** The aids the editor draws: those set by hand, else the level's. */
export const aidsOf = (settings: Pick<LearnSettings, 'level' | 'custom'>): Aids => settings.custom ?? levelAids(settings.level);

/** Whether the teachers' tools show: in teacher mode, and in debug mode, which includes it. */
export const teacherTools = (settings: Pick<LearnSettings, 'teacher' | 'debug'>) => settings.teacher || settings.debug;

const same = (a: Aids, b: Aids) => (Object.keys(a) as (keyof Aids)[]).every((aid) => a[aid] === b[aid]);

const KEY = 'quantus-learning.settings';

export const DEFAULTS: LearnSettings = {
  language: navigator.language.startsWith('de') ? 'de' : 'en',
  theme: SYSTEM_THEME,
  // Learners start working on their own: they draw the aids themselves, the app checks.
  level: 2,
  custom: null,
  game: true,
  teacher: false,
  debug: false,
  freeOrder: true,
};

type Saved = Partial<LearnSettings> & { aids?: Partial<Aids>; startView?: unknown };

/**
 * The settings as saved, older ones included: those saved before the levels had only `aids`,
 * which become level 1 when all were on, else level 2, with the aids kept by hand unless all
 * were off.
 */
export function migrate(saved: Saved, defaults: LearnSettings = DEFAULTS): LearnSettings {
  // `startView` chose between map and list in game mode; game mode is now always the map.
  const { aids, startView: _, ...rest } = saved;
  const settings = { ...defaults, ...rest };
  if (!saved.level && aids) {
    const old = { ...AIDS_OFF, ...aids };
    settings.level = same(old, AIDS_ON) ? 1 : 2;
    settings.custom = same(old, AIDS_ON) || same(old, AIDS_OFF) ? null : old;
  }
  if (!LEVELS.includes(settings.level)) settings.level = defaults.level;
  if (settings.custom) settings.custom = { ...AIDS_OFF, ...settings.custom };
  return settings;
}

function load(): LearnSettings {
  try {
    return migrate(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Saved);
  } catch {
    return DEFAULTS;
  }
}

/** The settings, kept in the browser's local storage. */
export function useLearnSettings() {
  const [settings, setSettings] = useState(load);
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(settings)), [settings]);
  return [settings, setSettings] as const;
}
