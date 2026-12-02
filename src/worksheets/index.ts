import type { WorksheetGenerator } from '../worksheet/model';
import { DIVIDER } from './divider';
import { ENERGY } from './energy';
import { FUSES } from './fuses';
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
 * Every worksheet, one per task family, in the order of the catalogue (design/exercise-types.md
 * § B): the order of the "Lektionen" menu.
 */
export const WORKSHEETS: WorksheetGenerator[] = [
  OHM_LAW,
  ENERGY,
  LINE,
  SERIES,
  PARALLEL,
  REAL_SOURCE,
  MIXED,
  DIVIDER,
  KIRCHHOFF,
  WHEATSTONE,
  THEVENIN,
  FUSES,
];

/**
 * The Einführung (design/exercise-types.md § G): how to work here, one lesson per kind of
 * interaction. Listed above the families; never a prerequisite, never in the Gemischte Übung.
 */
export const INTRODUCTION: WorksheetGenerator[] = [FIRST_STEPS, TYPING_LESSON, MARKING, WORKING, DRAWING];

/** Every lesson a link can open: the Einführung and the families. */
export const LESSONS: WorksheetGenerator[] = [...INTRODUCTION, ...WORKSHEETS];
