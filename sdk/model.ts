import type { EditorElement } from '@quantus/circuit/model';
import type { Frame } from '@quantus/schematic/frames';
import type { Check, DrawnCircuit, LogicFunction, Named, Plot } from '@sdk/checks';
import type { Random } from '@sdk/random';
import type { Device, Level, Spotlight } from '@sdk/subject';
import type { Language, Localized } from '@sdk/text';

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
  /** A logic function shown instead of a circuit (the digital pack): a gate circuit, a table or a KV map. */
  logic?: LogicFigure;
  parts: Part[];
  /** Weiterdenken: variations after the parts. */
  further: Station[];
  cards: InfoCard[];
  /**
   * The topics of the Formelsammlung it links (a pack of the format 2, spec/book.md): `ohm`,
   * `ohm#solved-for`, `electrical:ohm`. Opened as their cards like `cards`; a station's, a hint's
   * or a frame's card may name one.
   */
  topics?: string[];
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

/** The worksheet's logic figure, or null if it has none. */
export const logicFigureOf = (worksheet: Worksheet): LogicFigure | null => worksheet.logic ?? null;

/**
 * A logic function shown (src/figures/logic): as a gate circuit drawn from `expression` with its
 * switches to try, as its truth table or as its KV map. Read only: the stations ask about it.
 */
export interface LogicFigure {
  kind: 'logic';
  show: 'circuit' | 'table' | 'kmap';
  /** The function: its inputs, most significant first, and its values for the table and the map. */
  function: LogicFunction;
  /** The circuit's expression, drawn gate by gate as it is written. */
  expression?: string;
  caption: Localized;
}

/** The worksheet's circuit figure, or null if it has none. */
export const circuitOf = (worksheet: Worksheet): CircuitFigure | null => (worksheet.figure?.kind === 'circuit' ? worksheet.figure : null);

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
  /** The languages its texts are written in, if not its subject's (`Subject.languages`). */
  languages?: Language[];
  /** The choices for "Gegeben"; one is drawn when none is chosen. */
  given: Variant[];
  make(random: Random, given: string): Worksheet;
}

/** A worksheet as a lesson's `make` writes it: its id, family and title are the lesson's. */
export type Sheet = Omit<Worksheet, 'id' | 'family' | 'title'>;

/** A lesson as `defineGenerator` makes it: a generator that keeps its scenarios. */
export interface Lesson<S = never> extends WorksheetGenerator {
  /** The scenarios it draws one of, in order. */
  scenarios: S[];
  /** A sheet made by its own functions (as an exam does), with the lesson's id, family and title. */
  sheet(sheet: Sheet): Worksheet;
}

/**
 * A lesson: a worksheet drawn anew for every seed. `make` gets the scenario drawn first from
 * `scenarios` (none without them) and writes the task; the lesson fills in its id, family and title.
 */
export function defineGenerator<S = never>(
  lesson: Omit<WorksheetGenerator, 'make'> & { scenarios?: S[]; make(random: Random, given: string, scenario: S): Sheet },
): Lesson<S> {
  const { make, scenarios = [], ...rest } = lesson;
  const sheet = (written: Sheet): Worksheet => ({ id: lesson.id, family: lesson.family, title: lesson.title, ...written });
  return {
    ...rest,
    scenarios,
    sheet,
    make: (random, given) => sheet(make(random, given, (scenarios.length ? random.pick(scenarios) : undefined) as S)),
  };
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
  | 'A25'
  | 'A26'
  | 'A27'
  | 'A28'
  | 'A29'
  | 'A30'
  | 'A31'
  | 'A32'
  | 'A33'
  | 'A34'
  | 'A35';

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

/** One stage of help: a thought prompt, a hint, the approach. */
export interface Hint {
  text: Localized;
  /** The info card it links. */
  card?: string;
}

/**
 * One line of a Lösungsweg ("Show working"). A line worked out (`formula`) is calculated by the
 * engine, the symbolic form first, then the values put in, then the result: the result becomes the
 * value of `quantity` in the lines after it. A line written (`line`) is shown as it is, as a step
 * of rearranging. `\sym{key}` in either is the quantity's name as the sheet has it.
 */
export type WorkingStep =
  | {
      /** What the line works out, above it. */
      note?: Localized;
      /** The quantity it works out, by key: `\sym{key}` in later lines takes its result. */
      quantity: string;
      /** The right side of its equation, LaTeX, its quantities as `\sym{key}`. */
      formula: string;
      /** The values put in, by key, LaTeX with units; the results of earlier lines need none. */
      values?: Record<string, string>;
      /** The names of quantities the sheet does not name, LaTeX (per language where it is a word) by key; else the key is the name. */
      names?: Record<string, string | Localized>;
      /** The unit the result is written in, as the station asks (`kWh`, `MJ`, `km/h`); a plain number is taken as in it; `%` for a plain ratio in percent, `€` for a plain number in euros. */
      unit?: string;
      line?: never;
    }
  | {
      note?: Localized;
      /** An equation as written, LaTeX, its quantities as `\sym{key}`. */
      line: string;
      names?: Record<string, string | Localized>;
      unit?: never;
      quantity?: never;
      formula?: never;
      values?: never;
    };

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
  /** The Lösungsweg, line by line, shown on "Show working" once the station is solved or its solution seen. */
  working?: WorkingStep[];
  /** Info cards the question links. */
  cards?: string[];
  /** The stations it builds on, by id: it is locked until they are done. */
  after?: string[];
  /** The devices it is offered on; all if not given. */
  devices?: Device[];
  /**
   * The levels it is asked on; all if not given. Another station may ask the same on the others,
   * such as an equation chosen below level 3 and set up by the learner from it.
   */
  levels?: Level[];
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
  /** What the formula's symbols stand for: the symbol in LaTeX, its name and its unit (LaTeX). */
  symbols?: CardSymbol[];
  /** Further paragraphs: a derivation, typical values, pitfalls; in the Formelsammlung, folded on a sheet. */
  more?: Localized[];
  /** One worked example. */
  example?: Localized;
}

/** A row of an info card's legend, e.g. `U`, "Spannung", `\mathrm{V}`. */
export interface CardSymbol {
  symbol: string;
  name: Localized;
  unit?: string;
}
