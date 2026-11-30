import { fixed, type WorksheetGenerator } from '../worksheet/model';
import { KIRCHHOFF } from './kirchhoff';

/** Every worksheet, in the order of the "Lektionen" menu. */
export const WORKSHEETS: WorksheetGenerator[] = [fixed(KIRCHHOFF)];
