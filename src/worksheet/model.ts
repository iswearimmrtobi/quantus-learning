import type { EditorElement } from '@quantus/circuit/model';
import type { LogicPart } from '@quantus/logic/circuit';
import type { Point } from '@quantus/schematic/geometry';
import type { Quantity } from '@sdk/checks';
import type { Localized } from '../texts';
import type { Drawing, Problem } from './drawing';
import type { DrawnCircuit, DrawProblem } from './draw';
import type { LineProblem } from './lines';
import type { Reduction, StepError } from './reduce';

/** The worksheet as the lessons write it (the authoring SDK), and what the app adds: verdicts and answers. */
export type * from '@sdk/model';
export { fixed, namesOf } from '@sdk/model';

/**
 * What a check says. `swapped`: the value of another station's quantity; `explained`: wrong
 * options chosen, with why (and `missing`: a right one was not chosen); `some`: these items (by
 * key) are wrong.
 */
export type Verdict =
  /**
   * Right, perhaps with warnings: what counts but is not as the figure has it. `names`: the
   * learner's names for quantities (A5 typed, A28) and parts (A27), by the quantity's key or the
   * part's id; `parts` (A27): the learner's part for each part of the worksheet, by id; `points`
   * (A27): where the points the checks name are in the drawing. `carried`: right with the
   * learner's own wrong results of these earlier parts of an exam (by letter), not the task's.
   */
  | { kind: 'right'; warnings?: Warning[]; names?: Record<string, string>; parts?: Record<string, string>; points?: Record<string, Point>; carried?: string[] }
  /** A27: what keeps the drawing from being the circuit of the text. */
  | { kind: 'drawing'; problem: DrawProblem }
  /** Typed lines (A5 typed, A28): what is wrong with them, and which lines are (by index). */
  | { kind: 'lines'; problems: LineProblem[]; wrong: string[] }
  | { kind: 'wrong' | 'waiting' | 'noUnit' | 'dimension' | 'sign' | 'prefix' | 'rounded' }
  | { kind: 'unitAsked'; unit: string }
  | { kind: 'swapped'; with: Localized }
  | { kind: 'unreadable'; reason: string }
  | { kind: 'explained'; why: Localized[]; missing: boolean }
  | { kind: 'some'; wrong: string[] }
  /** A12, A13: what each cell's check said, by its key. */
  | { kind: 'cells'; cells: Record<string, Verdict> }
  /** A16: a step that does not hold (by its index), or steps that leave more than one resistance. */
  | { kind: 'step'; step: number; error: StepError }
  | { kind: 'notReduced' }
  /** A17: no fault of the part tapped gives the readings. */
  | { kind: 'notFault' }
  /** A9: one term with the wrong sign, one too many or one missing (LaTeX). */
  | { kind: 'term'; slip: 'sign' | 'extra' | 'missing'; term: string }
  /** A9: quantities the circuit does not have. */
  | { kind: 'symbols'; symbols: string[] }
  /** A9: an expression typed, not an equation. */
  | { kind: 'noEquation' }
  /** A9: an equation that holds, but not solved for the symbol asked (LaTeX). */
  | { kind: 'notSolvedFor'; symbol: string }
  /** A15: the requirements not met, as the task says them, or a part the task gave taken away or changed. */
  | { kind: 'build'; unmet: Localized[] }
  | { kind: 'given'; part: string }
  /** A15: the circuit built has no solution. */
  | { kind: 'unsolved'; reason: string }
  /** A21: the component chosen is too small, too large, or not the best of those that do. */
  | { kind: 'component'; why: Localized }
  /** The marks drawn on the figure: what is wrong with them, and which marks are (by `markKey`). */
  | { kind: 'marks'; problems: Problem[]; wrong: string[] }
  /**
   * The logic and number kinds (A25, A26, A29–A35): what is wrong, as a text key of `logic.*` with
   * its values (LaTeX in `$…$`), and the items that are (cells, blocks, terms, bits), by key.
   */
  | { kind: 'logic'; key: string; values?: Record<string, string>; wrong: string[] };

/**
 * What a right answer may carry: a name with another index than the figure's (`usual`), which is
 * used from then on; a quantity named that is not asked; a part named with a letter unusual for
 * its kind. Names are LaTeX.
 */
export type Warning = { kind: 'otherName'; name: string; usual: string } | { kind: 'extra'; name: string } | { kind: 'partName'; name: string };

/** A11: the quantity chosen and the value found for it. */
export interface OwnAnswer {
  part: string;
  quantity: Quantity;
  value: string;
}

/**
 * A learner's answer: a value typed or a model chosen; the options chosen; the quantity chosen with
 * its value; a choice per item, by the item's key; or the marks drawn on the figure.
 */
/** A34: a gate circuit built in the logic editor. */
export interface LogicDrawing {
  logic: LogicPart[];
}

export type Answer = string | string[] | OwnAnswer | Record<string, string> | Drawing | Reduction | EditorElement[] | DrawnCircuit | LogicDrawing;

