import { fixed, type WorksheetGenerator } from '../worksheet/model';
import { KIRCHHOFF } from './kirchhoff';
import { OHM_LAW } from './ohm';
import { REAL_SOURCE } from './real-source';

/** Every worksheet, in the order of the "Lektionen" menu. */
export const WORKSHEETS: WorksheetGenerator[] = [OHM_LAW, fixed(KIRCHHOFF, [{ id: 'source-resistors', label: { en: 'Source voltage and resistors', de: 'Quellenspannung und Widerstände' } }]), REAL_SOURCE];
