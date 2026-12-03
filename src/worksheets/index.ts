import type { WorksheetGenerator } from '../worksheet/model';
import { DIVIDER } from './divider';
import { CIRCUIT } from './circuit';
import { ENERGY } from './energy';
import { FUSES } from './fuses';
import { GENERATOR_TEST } from './generator-test';
import { DRAWING } from './intro/drawing';
import { FIRST_STEPS } from './intro/first-steps';
import { MARKING } from './intro/marking';
import { TYPING_LESSON } from './intro/typing';
import { WORKING } from './intro/working';
import { KIRCHHOFF } from './kirchhoff';
import { LINE } from './line';
import { MIXED } from './mixed';
import { OHM_LAW } from './ohm';
import { PARALLEL } from './parallel';
import { REAL_SOURCE } from './real-source';
import { SERIES } from './series';
import { THEVENIN } from './thevenin';
import { WHEATSTONE } from './wheatstone';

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
  THEVENIN,
];

/**
 * The Einführung (design/exercise-types.md § G): how to work here, one lesson per kind of
 * interaction. Listed above the families; never a prerequisite, never in the Gemischte Übung.
 */
export const INTRODUCTION: WorksheetGenerator[] = [FIRST_STEPS, TYPING_LESSON, MARKING, WORKING, DRAWING];

/** Every lesson a link can open: the Einführung and the families. */
export const LESSONS: WorksheetGenerator[] = [...INTRODUCTION, ...WORKSHEETS];

/**
 * Lessons for trying the app out: listed in the menu only in debug mode, but a link opens them
 * always. Never on the map, in the path or in the Gemischte Übung.
 */
export const DEBUG_LESSONS: WorksheetGenerator[] = [GENERATOR_TEST];
