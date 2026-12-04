import type { CircuitFigure, Worksheet } from '../../worksheet/model';

/** The worksheet's circuit figure, or null if it has none. */
export const circuitOf = (worksheet: Worksheet): CircuitFigure | null => (worksheet.figure?.kind === 'circuit' ? worksheet.figure : null);
