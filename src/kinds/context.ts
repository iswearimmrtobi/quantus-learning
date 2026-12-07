import type { Kirchhoff } from '@quantus/api';
import type { EditorElement } from '@quantus/circuit/model';
import type { Carried } from '../exam/carried';
import type { Localized } from '../texts';
import type { Drawing } from '../worksheet/drawing';
import type { ValueCheck } from '../worksheet/model';

/**
 * What an answer is checked against: the circuit as the figure shows it, and its solution (an
 * empty circuit and no solution on a sheet without a circuit figure).
 */
export interface Context {
  elements: EditorElement[];
  solution: Kirchhoff | null;
  /** The worksheet's other value stations, to notice an answer that belongs to one of them. */
  others?: { title: Localized; check: ValueCheck }[];
  /** The marks on the figure, the learner's with the engine's for what they are not asked to draw. */
  drawing?: Drawing;
  /** The learner's names for quantities, as the figure's (`U_0` → `U_q`), for equations. */
  aliases?: Record<string, string>;
  /**
   * In an exam: the circuit as the learner's own earlier results make it (Folgefehler), and the
   * parts they come from. A value right there counts.
   */
  carried?: Carried | null;
}
