import type { EditorElement, EditorKind } from '@quantus/circuit/model';
import type { Frame, FrameTerminal } from '@quantus/schematic/frames';
import type { Point } from '@quantus/schematic/geometry';
import type { Device } from '../device';
import type { Random } from '../generate/random';
import type { Level } from '../settings';
import type { Spotlight } from '../spotlights';
import type { Localized } from '../texts';
import type { ArrowsAsked, Drawing, Problem } from './drawing';
import type { DrawnCircuit, DrawProblem } from './draw';
import type { LineProblem } from './lines';
import type { Reduction, StepError } from './reduce';

/**
 * A worksheet (design/layout.md): one task family's scenario on a circuit, its parts a), b), c)
 * with their stations, then Weiterdenken. Texts are given per language; `$…$` in them is LaTeX.
 */
export interface Worksheet {
  id: string;
  /** The task family it belongs to (design/exercise-types.md § B), e.g. `B10`. */
  family: string;
  title: Localized;
  /** One line under the title. */
  intro: Localized;
  /** The task card: what happens. The sub-tasks are the parts' own. */
  scenario: Localized;
  circuit: EditorElement[];
  /**
   * Parts whose value the text does not give (a device known by the voltage and current measured
   * on it): A27 takes them drawn without a value, or with the right one.
   */
  open?: string[];
  /** A27: what the drawing asks beyond the usual, said in the question and the editor (a cable's cores). */
  drawNote?: Localized;
  /** A27: what the drawing starts with instead of an empty editor (an exam's earlier part). */
  drawStart?: DrawnCircuit;
  /** Frames around the parts that model one real thing, their labels per language. */
  frames: WorksheetFrame[];
  /** The info card a frame's label opens, by frame id. */
  frameCards?: Record<string, string>;
  /** Under the figure while no station asks anything of it. */
  caption: Localized;
  parts: Part[];
  /** Weiterdenken: variations after the parts. */
  further: Station[];
  cards: InfoCard[];
  /** A lesson of the Einführung shows at its own level, with its aids, whatever the setting. */
  level?: Level;
  /** The learner chooses the tools above the figure: no station takes up its own. */
  ownTools?: boolean;
  /** The Einführung: the parts of the page each station is about, by station id, shown while it is open. */
  spotlights?: Record<string, Spotlight[]>;
  /** The Einführung: what the lesson teaches, one point each, at the top of the dialog it opens with. */
  learn?: Localized[];
  /** The Einführung: a word before the sheet, in the dialog it opens with (paragraphs split by blank lines). */
  welcome?: Localized;
}

/**
 * A worksheet as it is drawn anew for every seed: what the "Lektionen" menu lists. `make` draws
 * the scenario and its values from `random` for the variant of what is given, so the same seed
 * and variant make the same worksheet.
 */
export interface WorksheetGenerator {
  id: string;
  family: string;
  title: Localized;
  /** One line on what the lesson teaches, for the start page. */
  summary: Localized;
  /** The choices for "Gegeben"; one is drawn when none is chosen. */
  given: Variant[];
  make(random: Random, given: string): Worksheet;
}

/** A worksheet written out, the same for every seed. */
export const fixed = (worksheet: Worksheet, summary: Localized, given: Variant[]): WorksheetGenerator => ({
  id: worksheet.id,
  family: worksheet.family,
  title: worksheet.title,
  summary,
  given,
  make: () => worksheet,
});

export type WorksheetFrame = Omit<Frame, 'label'> & { label: Localized };

/** A choice of what the task gives. */
export interface Variant {
  id: string;
  label: Localized;
}

/** A part a), b), c) of the worksheet: a heading, its sub-task as the learner would get it on paper, and its stations. */
export interface Part {
  title: Localized;
  task?: Localized;
  stations: Station[];
}

/** The station kinds built so far (design/exercise-types.md § A). */
export type StationKind =
  | 'A1'
  | 'A2'
  | 'A3'
  | 'A4'
  | 'A5'
  | 'A6'
  | 'A7'
  | 'A8'
  | 'A9'
  | 'A10'
  | 'A11'
  | 'A12'
  | 'A13'
  | 'A14'
  | 'A15'
  | 'A16'
  | 'A17'
  | 'A19'
  | 'A20'
  | 'A21'
  | 'A22'
  | 'A23'
  | 'A27'
  | 'A28';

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

/** The names a quantity may take, the figure's first. */
export const namesOf = (named: Named) => named.names ?? [named.symbol];

/** A5 typed: a value of the text (LaTeX, as in `GivenValue`) and the names its quantity may take. */
export interface TypedValue {
  /** The quantity's key: the learner's name for it is kept under it. */
  id: string;
  value: string | Localized;
  names: string[];
}

/**
 * A5: a value from the text (LaTeX, per language where it has a decimal comma), with the words
 * around it, and the symbols it may go to.
 */
export interface GivenValue {
  value: string | Localized;
  note?: Localized;
  answers: string[];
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
 * A19: a slider that sets one parameter of a part, the figure solved anew as it moves; `unit` is
 * the parameter's unit as Quantus reads it (`\Omega`, `V`, `°C`), `symbol` its name (LaTeX).
 */
export interface Slider {
  part: string;
  /** More parts set to the same value, such as both cores of a cable. */
  also?: string[];
  field: 'r' | 'u' | 'i' | 'temp' | 'length' | 'area' | 'internalResistance';
  /** The field's value as Quantus reads it, `{x}` standing for the slider's number (a core's ρ·l/A); else the number with `unit`. */
  template?: string;
  symbol: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  /** Where it stands at first: the part's value in the task. */
  start: number;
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

/** How a station is answered and checked; its kind names the station in the catalogue. */
export type Check =
  | ({ type: 'value' } & ValueCheck)
  /** A11: any quantity of any part, as the learner chooses. */
  | { type: 'own' }
  /** A1: the frame `frame`, a "?" placeholder in the figure, gets the model chosen. */
  | { type: 'model'; frame: string; options: ModelOption[] }
  /** A5: each value from the text goes to one of `symbols`. */
  | { type: 'assign'; symbols: Named[]; items: GivenValue[] }
  /** A5 typed (level 2 on): a line `name = value` for each value of the text. */
  | { type: 'given'; items: TypedValue[] }
  /** A28: the quantities asked, a line with a name each. */
  | { type: 'asked'; quantities: Named[] }
  /**
   * A27: the circuit drawn in an empty editor with the parts of `palette`; right if Quantus finds it
   * is `circuit` and each of `frames` is drawn around the same parts, with its label.
   */
  | { type: 'draw'; circuit: EditorElement[]; frames: WorksheetFrame[]; palette: EditorKind[]; points?: Point[]; open?: string[]; note?: Localized; start?: DrawnCircuit }
  /** A6: one option is right, or with `multiple` several. */
  | { type: 'choice'; multiple?: boolean; options: ChoiceOption[] }
  /** A7: whether each quantity rises, falls or stays when the circuit changes so. */
  | { type: 'tendency'; changes: Change[]; quantities: (Named & { part: string; quantity: Quantity })[] }
  /**
   * A2: arrows drawn on the figure. `given`: current arrows already there, in random directions
   * (the learner fits the voltage arrows to them).
   */
  | ({ type: 'arrows'; given?: { id: string; forward: boolean }[] } & ArrowsAsked)
  /** A3: the junctions marked on the figure. */
  | { type: 'junctions' }
  /** A4: loops drawn in the meshes of the figure. */
  | { type: 'loops' }
  /**
   * A8: the sign of each term of a rule in the learner's own arrows: the junction rule of the
   * `index`-th junction that is not left out, or the rule of the `index`-th loop.
   */
  | { type: 'signs'; rule: 'junction' | 'loop'; index: number }
  /**
   * A9: an equation typed in. Right if it is one of the junction or loop rules in the learner's own
   * arrows and loops (`rules`), or one of `expected` (LaTeX), whatever its order, sides, factor or
   * the quantity it is solved for. `definitions` (symbol → expression) and `values` (symbol →
   * number in SI units) let other forms count, as the engine's `check_equation` takes them.
   */
  /**
   * A12: U, I and P (the `quantities`) of each part in `rows`, a value with its unit per cell, each
   * checked as A10 is. A cell's key is `part:quantity`.
   */
  | { type: 'table'; rows: { part: string; symbol: string }[]; quantities: Quantity[] }
  /**
   * A13: the power the sources give and the power taken, which must be equal. A source being
   * charged may count either way: as a source giving negative power, or as taking power.
   */
  | { type: 'balance' }
  /**
   * A16: the resistor network seen from the source `source`, reduced step by step (series,
   * parallel, star–delta) until one resistance is left; every step must hold where it is taken.
   */
  | { type: 'reduce'; source: string }
  /**
   * A17: the faulty part, tapped on the figure. Right if a fault there (broken, bridged, or a source
   * the wrong way round) makes the circuit give every reading; a reading of zero fits a part taken out.
   * `part` is the one the task was made with, which the solution shows.
   */
  | { type: 'fault'; readings: Reading[]; part: string }
  /**
   * A15: a circuit built in the full editor, from `start` (the parts the task gives, which must
   * stay as they are) with the parts of `palette`; right if, solved by Quantus, it meets every
   * requirement. `example` is a circuit that does, for the solution.
   */
  | { type: 'build'; start: EditorElement[]; palette: EditorKind[]; requirements: Requirement[]; example: EditorElement[] }
  /**
   * A20: a graph sketched by dragging a point at each of `xs` up or down; right if each lies
   * within `tolerance` (a share of the y-axis's range) of the curve.
   */
  | { type: 'sketch'; plot: Plot; xs: number[]; tolerance: number }
  /**
   * A21: one of `options`, which must meet the requirement: its value at least `min` and at most
   * `max`; with `best`, the smallest (or largest) of those that do.
   */
  | { type: 'component'; options: ComponentOption[]; min?: number; max?: number; best?: 'smallest' | 'largest'; why: { low: Localized; high: Localized; best?: Localized } }
  /**
   * A23: the steps of a method put in order, `steps` as they belong; the pairs in `free` may stand
   * either way round. `start` is the order shown at first.
   */
  | { type: 'order'; steps: MethodStep[]; free?: [string, string][]; start: string[] }
  | { type: 'equation'; rules?: ('junction' | 'loop')[]; expected?: string[]; definitions?: Record<string, string>; values?: Record<string, string> };

/** The stations that are answered on the figure. */
export const ON_FIGURE = ['arrows', 'junctions', 'loops', 'fault'] as const;
export const onFigure = (check: Check): check is Extract<Check, { type: (typeof ON_FIGURE)[number] }> => (ON_FIGURE as readonly string[]).includes(check.type);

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
  /** A15: the requirements not met, as the task says them, or a part the task gave taken away or changed. */
  | { kind: 'build'; unmet: Localized[] }
  | { kind: 'given'; part: string }
  /** A15: the circuit built has no solution. */
  | { kind: 'unsolved'; reason: string }
  /** A21: the component chosen is too small, too large, or not the best of those that do. */
  | { kind: 'component'; why: Localized }
  /** The marks drawn on the figure: what is wrong with them, and which marks are (by `markKey`). */
  | { kind: 'marks'; problems: Problem[]; wrong: string[] };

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
export type Answer = string | string[] | OwnAnswer | Record<string, string> | Drawing | Reduction | EditorElement[] | DrawnCircuit;

/** One stage of help: a thought prompt, a hint, the approach. */
export interface Hint {
  text: Localized;
  /** The info card it links. */
  card?: string;
}

/** One interaction of a worksheet, as a card with its number, title, question and check. */
export interface Station {
  /** Unique in the worksheet; locks and the Protokoll refer to it. */
  id: string;
  kind: StationKind;
  title: Localized;
  question: Localized;
  check: Check;
  /** Thought prompt → hint → approach. */
  hints: [Hint, Hint, Hint];
  /** How the solution is reached; the value itself comes from the engine. */
  solution: Localized;
  /** Info cards the question links. */
  cards?: string[];
  /** The stations it builds on, by id: it is locked until they are done. */
  after?: string[];
  /** The devices it is offered on; all if not given. */
  devices?: Device[];
  /** Offered instead where this one is not; without it the station is skipped there. */
  instead?: Station;
  /** What the figure expects while this station is the one to work on. */
  caption?: Localized;
  /** Works on the figure: on a narrow page it links back up to it. */
  onFigure?: boolean;
  /** An example answer for the empty input. */
  placeholder?: string;
  /** A graph shown with the question (A19, A20). */
  plot?: Plot;
  /** A19: the slider the learner explores with; the figure follows it. */
  slider?: Slider;
  /** The clips "Zeig mir, wie" (ids of `CLIPS`) where those of its check do not show what it asks. */
  clips?: string[];
}

/** An info card: a short explanation with formulas and a small figure. */
export interface InfoCard {
  id: string;
  title: Localized;
  /** Paragraphs. */
  body: Localized[];
  /** A formula shown on its own line, LaTeX. */
  formula?: string;
  figure?: { elements: EditorElement[]; frames?: Frame[] };
}
