import type { EditorElement } from '@quantus/circuit/model';
import type { Frame } from '@quantus/schematic/frames';
import type { Check, Named, Plot, Quantity } from '@sdk/checks';
import type { Point } from '@quantus/schematic/geometry';
import type { Device } from '../device';
import type { Random } from '../generate/random';
import type { Level } from '../settings';
import type { Spotlight } from '../spotlights';
import type { Localized } from '../texts';
import type { Drawing, Problem } from './drawing';
import type { DrawnCircuit, DrawProblem } from './draw';
import type { LineProblem } from './lines';
import type { Reduction, StepError } from './reduce';

/**
 * A worksheet (design/layout.md): one task family's scenario, perhaps on a figure, its parts a),
 * b), c) with their stations, then Weiterdenken. Texts are given per language; `$…$` in them is LaTeX.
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
  /** What the task is drawn as beside the task card; a sheet without one has only the task card. */
  figure?: Figure;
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

/** The figures a worksheet may have. */
export type Figure = CircuitFigure;

/** A circuit in the Quantus editor (src/figures/circuit): the stations work on it, and from level 3 the learner draws it first (A27). */
export interface CircuitFigure {
  kind: 'circuit';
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

export type * from '@sdk/checks';

/** The names a quantity may take, the figure's first. */
export const namesOf = (named: Named) => named.names ?? [named.symbol];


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
