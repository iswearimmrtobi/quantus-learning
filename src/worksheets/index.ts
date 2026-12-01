import type { WorksheetGenerator } from '../worksheet/model';
import { DIVIDER } from './divider';
import { KIRCHHOFF } from './kirchhoff';
import { MIXED } from './mixed';
import { OHM_LAW } from './ohm';
import { PARALLEL } from './parallel';
import { REAL_SOURCE } from './real-source';
import { SERIES } from './series';
import { WHEATSTONE } from './wheatstone';

/**
 * Every worksheet, one per task family, in the order of the catalogue (design/exercise-types.md
 * § B): the order of the "Lektionen" menu.
 */
export const WORKSHEETS: WorksheetGenerator[] = [
  OHM_LAW,
  SERIES,
  PARALLEL,
  REAL_SOURCE,
  MIXED,
  DIVIDER,
  KIRCHHOFF,
  WHEATSTONE,
];
