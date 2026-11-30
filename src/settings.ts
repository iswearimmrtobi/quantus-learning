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

export interface LearnSettings {
  language: string;
  theme: string;
  aids: Aids;
}

export const AIDS_ON: Aids = { junctions: true, currentArrows: true, voltageArrows: true, loops: true, working: true };
export const AIDS_OFF: Aids = { junctions: false, currentArrows: false, voltageArrows: false, loops: false, working: false };

const KEY = 'quantus-learning.settings';

const DEFAULTS: LearnSettings = {
  language: navigator.language.startsWith('de') ? 'de' : 'en',
  theme: SYSTEM_THEME,
  // Learners start with the aids off: they draw them themselves, the app checks.
  aids: AIDS_OFF,
};

function load(): LearnSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<LearnSettings>;
    return { ...DEFAULTS, ...saved, aids: { ...DEFAULTS.aids, ...saved.aids } };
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
