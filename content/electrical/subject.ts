import { defineSubject, type WorksheetGenerator } from '@sdk/index';
import { EXAMS } from './exams';
import { DIVIDER } from './divider/generator';
import { CIRCUIT } from './circuit/generator';
import { ENERGY } from './energy/generator';
import { FUSES } from './fuses/generator';
import { DRAWING } from './einfuehrung/drawing';
import { MARKING } from './einfuehrung/marking';
import { WORKING } from './einfuehrung/working';
import { KIRCHHOFF } from './kirchhoff/generator';
import { LINE } from './line/generator';
import { MIXED } from './mixed/generator';
import { OHM_LAW } from './ohm/generator';
import { PARALLEL } from './parallel/generator';
import { REAL_SOURCE } from './real-source/generator';
import { SERIES } from './series/generator';
import { THEVENIN } from './thevenin/generator';
import { WHEATSTONE } from './wheatstone/generator';
import { STAR_DELTA } from './star-delta/generator';

/**
 * Every worksheet, one per task family, in the order they are learnt (design/exercise-types.md
 * § D): each after the families it builds on. The order of the "Lektionen" menu and of "Weiter".
 */
export const WORKSHEETS: WorksheetGenerator[] = [
  CIRCUIT,
  OHM_LAW,
  ENERGY,
  SERIES,
  LINE,
  PARALLEL,
  FUSES,
  DIVIDER,
  WHEATSTONE,
  REAL_SOURCE,
  MIXED,
  KIRCHHOFF,
  STAR_DELTA,
  THEVENIN,
];

/**
 * The pack's own Einführung (design/exercise-types.md § G), T3 on: the circuit's tools, after the
 * app's shared T1 and T2. Listed above the families; never a prerequisite, never in the Gemischte
 * Übung.
 */
export const INTRODUCTION: WorksheetGenerator[] = [MARKING, WORKING, DRAWING];

/** Every lesson of the pack: its own Einführung and the families (the app puts T1 and T2 first). */
export const LESSONS: WorksheetGenerator[] = [...INTRODUCTION, ...WORKSHEETS];

/**
 * The task families each family builds on (design/exercise-types.md § D), only the nearest:
 * what those build on is implied. A family is offered, not forced, once those are done; one not
 * named here builds on none.
 */
const BUILDS_ON: Record<string, string[]> = {
  B1: ['B0'],
  B2: ['B1'],
  B3: ['B4'],
  B4: ['B1'],
  B5: ['B4'],
  B6: ['B5'],
  B7: ['B5'],
  B8: ['B5'],
  B9: ['B7'],
  B10: ['B7', 'B6'],
  B11: ['B8'],
  B12: ['B10'],
  B13: ['B1'],
  B14: ['B1'],
  B15: ['B13', 'B14'],
  B16: ['B15'],
  B17: ['B4'],
  B18: ['B17'],
  B19: ['B21'],
  B20: ['B19'],
  B22: ['B5', 'B3'],
  B23: ['B10'],
};

/** Electrical engineering: the official pack, as its tab and start page show it. */
export const ELECTRICAL = defineSubject({
  id: 'electrical',
  version: '1.0.0',
  title: { en: 'Electrical engineering 1', de: 'Elektrotechnik 1' },
  intro: {
    en: "From Ohm's law to equivalent sources, on real circuits. Every task is drawn anew with its own values, and every answer is checked by the Quantus engine.",
    de: 'Vom Ohmschen Gesetz bis zur Ersatzquelle, an echten Schaltungen. Jede Aufgabe wird mit eigenen Werten neu gezogen, und jede Antwort prüft die Quantus-Engine.',
  },
  introduction: INTRODUCTION,
  worksheets: WORKSHEETS,
  exams: EXAMS,
  buildsOn: BUILDS_ON,
  world: 'schematic',
  levels: [
    {
      name: { en: '1 Guided', de: '1 Geführt' },
      meaning: { en: 'The editor draws arrows, junctions and loops; you pick what the text gives.', de: 'Der Editor zeichnet Pfeile, Knoten und Maschen; du ordnest zu, was der Text angibt.' },
    },
    {
      name: { en: '2 Calculate yourself', de: '2 Selbst rechnen' },
      meaning: { en: 'You write down what is given and asked and draw the aids yourself.', de: 'Du schreibst Gegebenes und Gesuchtes selbst auf und zeichnest die Hilfen selbst.' },
    },
    {
      name: { en: '3 Draw yourself', de: '3 Selbst zeichnen' },
      meaning: { en: 'On top of that you draw the circuit from the text, name its parts and frame them.', de: 'Dazu zeichnest du die Schaltung aus dem Text, benennst ihre Bauteile und rahmst sie ein.' },
    },
    {
      name: { en: '4 Exam', de: '4 Prüfung' },
      meaning: { en: 'Like 3, with no hints, no locks and no solution.', de: 'Wie 3, ohne Hinweise, ohne Sperren und ohne Lösung.' },
    },
  ],
  aids: ['junctions', 'currentArrows', 'voltageArrows', 'loops', 'working'],
  milestones: [
    {
      id: 'basics',
      sign: 'Ω',
      title: { en: 'Basics', de: 'Grundlagen' },
      how: {
        en: "Finish the circuit, Ohm's law, energy, series connection, lines and parallel connection.",
        de: 'Schließe Stromkreis, Ohmsches Gesetz, Energie, Reihenschaltung, Leitungen und Parallelschaltung ab.',
      },
      families: ['B0', 'B1', 'B2', 'B4', 'B3', 'B5'],
    },
    {
      id: 'applications',
      sign: '⏚',
      title: { en: 'In practice', de: 'In der Praxis' },
      how: {
        en: 'Finish fuses, the voltage divider, the Wheatstone bridge and the real source.',
        de: 'Schließe Sicherungen, Spannungsteiler, Wheatstone-Brücke und reale Quelle ab.',
      },
      families: ['B22', 'B8', 'B11', 'B6'],
    },
    {
      id: 'networks',
      sign: 'Σ',
      title: { en: 'Networks', de: 'Netzwerke' },
      how: {
        en: "Finish mixed networks, Kirchhoff's rules, star–delta and the equivalent source.",
        de: 'Schließe gemischte Schaltungen, Kirchhoffsche Regeln, Stern-Dreieck und Ersatzquelle ab.',
      },
      families: ['B7', 'B10', 'B23', 'B12'],
    },
  ],
});

export default ELECTRICAL;
