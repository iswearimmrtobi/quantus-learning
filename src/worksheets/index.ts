import { fixed, type WorksheetGenerator } from '../worksheet/model';
import { DIVIDER } from './divider';
import { KIRCHHOFF } from './kirchhoff';
import { OHM_LAW } from './ohm';
import { PARALLEL } from './parallel';
import { REAL_SOURCE } from './real-source';
import { SERIES } from './series';

/**
 * Every worksheet, one per task family, in the order of the catalogue (design/exercise-types.md
 * § B): the order of the "Lektionen" menu.
 */
export const WORKSHEETS: WorksheetGenerator[] = [
  OHM_LAW,
  SERIES,
  PARALLEL,
  REAL_SOURCE,
  DIVIDER,
  fixed(KIRCHHOFF, [{ id: 'source-resistors', label: { en: 'Source voltage and resistors', de: 'Quellenspannung und Widerstände' } }]),
];
