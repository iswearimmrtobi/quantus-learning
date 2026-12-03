import { useEffect, useState } from 'react';
import { SYSTEM_THEME } from '@quantus/theme';

/**
 * The aids the editor draws by itself. Each one switched off is the learner's to work out:
 * the junctions, the reference directions of the currents and voltages, and the loops.
 */
export interface Aids {
  junctions: boolean;
  currentArrows: boolean;
  voltageArrows: boolean;
  loops: boolean;
  /** The engine's working: the equations, the matrix and its steps. */
  working: boolean;
}

/**
 * How much the learner does alone (design/exercise-types.md § C): 1 Geführt, 2 Selbst rechnen,
 * 3 Selbst zeichnen, 4 Prüfung.
 */
export type Level = 1 | 2 | 3 | 4;
export const LEVELS: Level[] = [1, 2, 3, 4];

export interface LearnSettings {
  language: string;
  theme: string;
  level: Level;
  /** The aids set by hand under "Anpassen"; they override the level's. */
  custom: Aids | null;
  /** Stars, points, level and badges on the start page; off, it shows only what is done. */
  game: boolean;
  /** The test tools on the pages: solve a station, a sheet or an exam part, reset them. */
  debug: boolean;
  /** With the game parts on, the start page as a world map or as the list of topics. */
  startView: StartView;
  /** Whether a topic may be started before the topics it builds on are done. */
  freeOrder: boolean;
}

export type StartView = 'map' | 'list';

export const AIDS_ON: Aids = { junctions: true, currentArrows: true, voltageArrows: true, loops: true, working: true };
export const AIDS_OFF: Aids = { junctions: false, currentArrows: false, voltageArrows: false, loops: false, working: false };

/** The aids a level draws: all on the guided level, none above it. */
export const levelAids = (level: Level): Aids => (level === 1 ? AIDS_ON : AIDS_OFF);

/** The aids the editor draws: those set by hand, else the level's. */
export const aidsOf = (settings: Pick<LearnSettings, 'level' | 'custom'>): Aids => settings.custom ?? levelAids(settings.level);

const same = (a: Aids, b: Aids) => (Object.keys(a) as (keyof Aids)[]).every((aid) => a[aid] === b[aid]);

const KEY = 'quantus-learning.settings';

const DEFAULTS: LearnSettings = {
  language: navigator.language.startsWith('de') ? 'de' : 'en',
  theme: SYSTEM_THEME,
  // Learners start working on their own: they draw the aids themselves, the app checks.
  level: 2,
  custom: null,
  game: true,
  debug: import.meta.env.DEV,
  startView: 'map',
  freeOrder: true,
};

type Saved = Partial<LearnSettings> & { aids?: Partial<Aids> };

/**
 * The settings as saved, older ones included: those saved before the levels had only `aids`,
 * which become level 1 when all were on, else level 2, with the aids kept by hand unless all
 * were off.
 */
export function migrate(saved: Saved, defaults: LearnSettings = DEFAULTS): LearnSettings {
  const { aids, ...rest } = saved;
  const settings = { ...defaults, ...rest };
  if (!saved.level && aids) {
    const old = { ...AIDS_OFF, ...aids };
    settings.level = same(old, AIDS_ON) ? 1 : 2;
    settings.custom = same(old, AIDS_ON) || same(old, AIDS_OFF) ? null : old;
  }
  if (!LEVELS.includes(settings.level)) settings.level = defaults.level;
  if (settings.startView !== 'map' && settings.startView !== 'list') settings.startView = defaults.startView;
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
