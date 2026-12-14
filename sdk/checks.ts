/**
 * The checks of the stations: what each station kind asks and what it is checked against, as the
 * lessons write them. Part of the authoring SDK.
 */
import type { EditorElement, EditorKind } from '@quantus/circuit/model';
import type { Frame, FrameTerminal } from '@quantus/schematic/frames';
import type { Point } from '@quantus/schematic/geometry';
import type { WorksheetFrame } from '@sdk/model';
import type { Localized } from '@sdk/text';

/** A circuit as drawn: its parts and the frames around them (A27). */
export interface DrawnCircuit {
  elements: EditorElement[];
  frames: Frame[];
}

/**
 * Pfeilsysteme: in the consumer system (Verbraucherzählpfeilsystem) current and voltage arrows
 * point the same way at a consumer and against each other at a source; in the generator system
 * (Erzeugerzählpfeilsystem) the other way round.
 */
export type ArrowSystem = 'consumer' | 'generator';

/** What A2 asks: current arrows, voltage arrows, both; and the voltages between frame terminals by name. */
export interface ArrowsAsked {
  currents: boolean;
  voltages: boolean;
  system: ArrowSystem;
  spans?: string[];
}

/** A quantity the engine works out for a part of the circuit. */
export type Quantity = 'current' | 'voltage' | 'power' | 'resistance';

/** A change to the circuit, for a tendency (A7) or a variation (A22). */
export interface Change {
  part: string;
  /** New parameters, such as `{ r: '2k\\Omega' }`. */
  set?: Partial<EditorElement>;
  /** The part is taken out. */
  remove?: boolean;
  /** The part is replaced by an ideal wire between its terminals, wherever it is drawn. */
  bridge?: boolean;
}

/** Whether a quantity rises, falls or stays (A7). */
export type Tendency = 'up' | 'down' | 'same';

/** What a circuit is between two of its points, seen as an equivalent source (Thévenin, Norton). */
export type SourceQuantity = 'voltage' | 'resistance' | 'current';

/**
 * A10, A14, A22: a value with its unit, checked against the engine's value of a part's quantity,
 * or against a fixed one (`expected`, LaTeX).
 */
export type ValueCheck = (
  | { part: string; quantity: Quantity; expected?: never; between?: never; source?: never }
  | { expected: string; part?: never; quantity?: never; between?: never; source?: never }
  /** The resistance the rest of the circuit has between the terminals of the source `between`. */
  | { between: string; part?: never; quantity?: never; expected?: never; source?: never }
  /**
   * The equivalent source of the parts `network` between the points `at` (A, then B; drawing
   * units), with the load taken off: its open-circuit voltage from A to B, its internal
   * resistance, or its short-circuit current.
   */
  | { source: SourceQuantity; at: [Point, Point]; network: string[]; part?: never; quantity?: never; expected?: never; between?: never }
) & {
  /** How far the answer may be off, relatively; 1 % by default. */
  tolerance?: number;
  /** An estimate: right within this factor either way (A14). */
  factor?: number;
  /** The sign counts: it follows the reference arrows drawn. */
  signed?: boolean;
  /** The answer must be given in this unit, as typed (A14 conversion), e.g. `mA`. */
  unit?: string;
  /** The value in the circuit after these changes (A22). */
  changes?: Change[];
  /** With `part`: this many times the part's value, as the drop across both cores of a cable is twice one core's. */
  times?: number;
  /**
   * An amount of money in euros, `expected` a plain number: the answer may carry €, EUR or Euro,
   * or be given in cents (ct).
   */
  currency?: boolean;
};

/** A17: a quantity of a part as measured, LaTeX with its unit. */
export interface Reading {
  part: string;
  quantity: Quantity;
  value: string;
}

/** A1: one of the small schematics to choose from, put into the placeholder frame when chosen. */
export interface ModelOption {
  id: string;
  label: Localized;
  /** Its parts, placed where the frame stands in the figure. */
  elements: EditorElement[];
  /** The small picture of it, where the parts as placed would draw too narrow; the parts by default. */
  picture?: EditorElement[];
  /** The frame's terminals with this model in it. */
  terminals?: FrameTerminal[];
  right?: boolean;
  /** Why it is not the model, for a wrong option. */
  why?: Localized;
}

/** A6: an option of a concept question. */
export interface ChoiceOption {
  id: string;
  text: Localized;
  /** A small circuit shown with it, as when a circuit is chosen in place of building one (A15 → A1). */
  picture?: EditorElement[];
  /** A small graph shown with it, as when a curve is chosen in place of sketching one (A20 → A1). */
  plot?: Plot;
  /** A gate circuit shown with it, drawn from an expression over `inputs`, as when one is chosen in place of building it on a phone (A34 → A6). */
  logic?: { inputs: string[]; latex: string; output?: string };
  right?: boolean;
  /** Why it is wrong, shown when it is chosen. */
  why?: Localized;
}

/** A quantity of the figure as a symbol (LaTeX): a value is assigned to it (A5), its tendency asked (A7). */
export interface Named {
  id: string;
  symbol: string;
  /** The names it may take when typed, the figure's first (`U_q`, `U_0`); `symbol` alone if not given. */
  names?: string[];
  /**
   * The part whose own value it is (a resistor's resistance, a source's voltage), which the figure
   * then shows under the learner's name; by default the part with the quantity's id, if there is one.
   */
  part?: string;
}

/** A5 typed: a value of the text (LaTeX, as in `GivenValue`) and the names its quantity may take. */
export interface TypedValue {
  /** The quantity's key: the learner's name for it is kept under it. */
  id: string;
  value: string | Localized;
  names: string[];
  /** An amount of money, or a price per unit: typed with €, ct, a unit after it, or none. */
  currency?: boolean;
}

/**
 * A5: a value from the text (LaTeX, per language where it has a decimal comma), with the words
 * around it, and the symbols it may go to.
 */
export interface GivenValue {
  value: string | Localized;
  note?: Localized;
  answers: string[];
  /** An amount of money in euros, or a price per unit (`0{,}09\,\tfrac{\text{€}}{\mathrm{min}}`): Quantus knows no currency. */
  currency?: boolean;
}

/** An axis of a graph: the quantity's symbol and unit (LaTeX), and the range shown. */
export interface Axis {
  symbol: string;
  unit: string;
  min: number;
  max: number;
}

/**
 * A graph of `y` over `x` (A19, A20), sampled by the engine as the analysis mode does: `latex` is
 * a function of `x`, both as plain numbers in the units of the axes.
 */
export interface Plot {
  latex: string;
  x: Axis;
  y: Axis;
}

/**
 * A15: what the circuit built must do, on a part the task gives: its quantity between `min` and
 * `max` (LaTeX with units, by magnitude), either may be left open.
 */
export interface Requirement {
  part: string;
  quantity: Quantity;
  min?: string;
  max?: string;
  /** How the task says it. */
  text: Localized;
}

/** A21: a component to choose, with its rating as a plain number in the unit the check compares in. */
export interface ComponentOption {
  id: string;
  label: Localized;
  value: number;
}

/** A23: a step of a method. */
export interface MethodStep {
  id: string;
  text: Localized;
}

/**
 * How a station is answered and checked, by the `type` of its check; its kind names the station
 * in the catalogue (design/exercise-types.md § A). Each entry is one station kind of the registry
 * (src/kinds), which knows how to ask, check and solve it.
 */
/** A row's value of a logic function: 0, 1 or don't care. */
export type LogicBit = '0' | '1' | '-';

/**
 * A logic function as its truth table: the inputs most significant first (c, b, a), so row i is
 * the number i; `values` holds one value per row. Named `name` (`f` if none).
 */
export interface LogicFunction {
  inputs: string[];
  name?: string;
  values: LogicBit[];
}

/** An intermediate column of a truth table: an expression of the inputs, LaTeX, and its heading. */
export interface TableColumn {
  latex: string;
  heading?: string;
}

/** How a word's bits stand for a number (Basis-N for a first course). */
export type Representation = 'unsigned' | 'signMagnitude' | 'onesComplement' | 'twosComplement' | 'gray' | 'bcd';

/** A number's format: base 2–36, word width 1–64 bits (none for any size), representation. */
export interface NumberFormat {
  base: number;
  width?: number;
  representation: Representation;
}

/** The form an expression is asked in (A31). */
export type ExpressionForm = 'any' | 'dnf' | 'knf' | 'canonicalDnf' | 'canonicalKnf' | 'minimalDnf' | 'minimalKnf' | 'nandOnly' | 'norOnly';

/** A gate of the palette of A34. */
export type GateKind = 'and' | 'or' | 'not' | 'nand' | 'nor' | 'xor' | 'xnor';

export interface CheckTypes {
  /** A10, A14, A22: a value with its unit. */
  value: ValueCheck;
  /** A11: any quantity of any part, as the learner chooses. */
  own: {};
  /** A1: the frame `frame`, a "?" placeholder in the figure, gets the model chosen. */
  model: { frame: string; options: ModelOption[] };
  /** A5: each value from the text goes to one of `symbols`. */
  assign: { symbols: Named[]; items: GivenValue[] };
  /** A5 typed (level 2 on): a line `name = value` for each value of the text. */
  given: { items: TypedValue[] };
  /** A28: the quantities asked, a line with a name each. */
  asked: { quantities: Named[] };
  /**
   * A27: the circuit drawn in an empty editor with the parts of `palette`; right if Quantus finds it
   * is `circuit` and each of `frames` is drawn around the same parts, with its label.
   */
  draw: { circuit: EditorElement[]; frames: WorksheetFrame[]; palette: EditorKind[]; points?: Point[]; open?: string[]; note?: Localized; start?: DrawnCircuit };
  /** A6: one option is right, or with `multiple` several. */
  choice: { multiple?: boolean; options: ChoiceOption[] };
  /** A7: whether each quantity rises, falls or stays when the circuit changes so. */
  tendency: { changes: Change[]; quantities: (Named & { part: string; quantity: Quantity })[] };
  /**
   * A2: arrows drawn on the figure. `given`: current arrows already there, in random directions
   * (the learner fits the voltage arrows to them).
   */
  arrows: { given?: { id: string; forward: boolean }[] } & ArrowsAsked;
  /** A3: the junctions marked on the figure. */
  junctions: {};
  /** A4: loops drawn in the meshes of the figure. */
  loops: {};
  /**
   * A8: the sign of each term of a rule in the learner's own arrows: the junction rule of the
   * `index`-th junction that is not left out, or the rule of the `index`-th loop.
   */
  signs: { rule: 'junction' | 'loop'; index: number };
  /**
   * A12: U, I and P (the `quantities`) of each part in `rows`, a value with its unit per cell, each
   * checked as A10 is. A cell's key is `part:quantity`.
   */
  table: { rows: { part: string; symbol: string }[]; quantities: Quantity[] };
  /**
   * A13: the power the sources give and the power taken, which must be equal. A source being
   * charged may count either way: as a source giving negative power, or as taking power.
   */
  balance: {};
  /**
   * A16: the resistor network seen from the source `source`, reduced step by step (series,
   * parallel, star–delta) until one resistance is left; every step must hold where it is taken.
   */
  reduce: { source: string };
  /**
   * A17: the faulty part, tapped on the figure. Right if a fault there (broken, bridged, or a source
   * the wrong way round) makes the circuit give every reading; a reading of zero fits a part taken out.
   * `part` is the one the task was made with, which the solution shows.
   */
  fault: { readings: Reading[]; part: string };
  /**
   * A15: a circuit built in the full editor, from `start` (the parts the task gives, which must
   * stay as they are) with the parts of `palette`; right if, solved by Quantus, it meets every
   * requirement. `example` is a circuit that does, for the solution.
   */
  build: { start: EditorElement[]; palette: EditorKind[]; requirements: Requirement[]; example: EditorElement[] };
  /**
   * A20: a graph sketched by dragging a point at each of `xs` up or down; right if each lies
   * within `tolerance` (a share of the y-axis's range) of the curve.
   */
  sketch: { plot: Plot; xs: number[]; tolerance: number };
  /**
   * A21: one of `options`, which must meet the requirement: its value at least `min` and at most
   * `max`; with `best`, the smallest (or largest) of those that do.
   */
  component: { options: ComponentOption[]; min?: number; max?: number; best?: 'smallest' | 'largest'; why: { low: Localized; high: Localized; best?: Localized } };
  /**
   * A23: the steps of a method put in order, `steps` as they belong; the pairs in `free` may stand
   * either way round. `start` is the order shown at first.
   */
  order: { steps: MethodStep[]; free?: [string, string][]; start: string[] };
  /**
   * A9: an equation typed in. Right if it is one of the junction or loop rules in the learner's own
   * arrows and loops (`rules`), or one of `expected` (LaTeX), whatever its order, sides, factor or
   * the quantity it is solved for. `definitions` (symbol → expression) and `values` (symbol →
   * number in SI units) let other forms count, as the engine's `check_equation` takes them.
   * `solvedFor` (a symbol, LaTeX): right only solved for it, that symbol alone on one side; the
   * first of `expected` solved for it is the right answer shown.
   */
  equation: { rules?: ('junction' | 'loop')[]; expected?: string[]; definitions?: Record<string, string>; values?: Record<string, string>; solvedFor?: string };
  /**
   * A25: the output column of a truth table filled with 0, 1 or – (and the `columns` in between
   * when asked); the cells of `given` (`column:row`) are filled already. Right cell by cell.
   */
  truthTable: { function: LogicFunction; columns?: TableColumn[]; given?: string[] };
  /**
   * A26: a number written in `format`: the decimal `value` (with a sign), checked by Basis-N, which
   * reads the learner's digits in the format; `from` shows it in another format first.
   */
  number: { value: string; format: NumberFormat; from?: { digits: string; format: NumberFormat } };
  /** A29: the function entered into an empty KV map, cell by cell; the rows of `given` are filled already. */
  kvFill: { function: LogicFunction; given?: number[] };
  /**
   * A30: blocks drawn on the KV map over the 1s (`dnf`) or the 0s (`knf`); right if every block is
   * one and they cover them all, with `minimal` only as a minimal set. Checked by Quantus.
   */
  kvBlocks: { function: LogicFunction; form: 'dnf' | 'knf'; minimal?: boolean };
  /**
   * A31: an expression, or a list of minterms or maxterms, for the function, in the `form` asked;
   * checked by Quantus: equal (the rows where not), then the form. `example` is a right one.
   */
  expression: { function: LogicFunction; form: ExpressionForm; example: string };
  /**
   * A32: terms listed, products of the DNF (sums of the KNF): implicants, all prime implicants, all
   * essential ones, or a cover of prime implicants; checked by Quantus term by term.
   */
  terms: { function: LogicFunction; form: 'dnf' | 'knf'; asked: 'implicants' | 'primes' | 'essentials' | 'cover' };
  /**
   * A33: the Quine–McCluskey table over the 1s and don't cares, round by round: each term's
   * pattern (`1-0`) in its group and whether it combined; checked by Quantus round by round.
   */
  qmcTable: { function: LogicFunction };
  /**
   * A34: a gate circuit built in the Quantus logic editor with the gates of `palette`, its switches
   * and its lamp named as the function's inputs and output; right if it is the function, within
   * `maxGates` gates and `maxLevels` levels. `example` is an expression in the palette's gates
   * (NAND as `\\uparrow`, NOR as `\\downarrow`), drawn as the solution.
   */
  gates: { function: LogicFunction; palette: GateKind[]; maxGates?: number; maxLevels?: number; example: string };
  /**
   * A35: a row of bits of `a` plus or minus `b` (binary, `width` bits) filled: the carries (borrows)
   * into the columns, the result, and the flags c and v, as `asked`. Checked by Basis-N.
   */
  bitRow: { a: string; b: string; operation: 'add' | 'subtract'; width: number; representation: 'unsigned' | 'twosComplement'; asked: ('carries' | 'result' | 'flags')[] };
}

/** The type of a check: a station kind of the registry. */
export type CheckType = keyof CheckTypes;

/** A check of the kind `T`, or of any kind. */
export type Check<T extends CheckType = CheckType> = { [K in T]: { type: K } & CheckTypes[K] }[T];

/**
 * A23: the steps of `answer` not in their place, in its order; none if it is right. A step is out
 * of place if one that belongs before it stands after it, unless the pair is `free`.
 */
export function outOfPlace(check: Check<'order'>, answer: string[]): string[] {
  const free = (a: string, b: string) => (check.free ?? []).some(([p, q]) => (p === a && q === b) || (p === b && q === a));
  const place = new Map(answer.map((id, k) => [id, k]));
  const wrong = new Set<string>();
  check.steps.forEach((first, i) =>
    check.steps.slice(i + 1).forEach((later) => {
      if (free(first.id, later.id)) return;
      if ((place.get(first.id) ?? -1) > (place.get(later.id) ?? -1)) wrong.add(later.id).add(first.id);
    }),
  );
  return answer.filter((id) => wrong.has(id));
}
