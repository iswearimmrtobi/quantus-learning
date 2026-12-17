import type { ExamGenerator } from '@sdk/exam';
import type { InfoCard, WorksheetGenerator } from '@sdk/model';
import { LANGUAGES, type Language, type Localized } from '@sdk/text';

/**
 * A subject: a start page of its own under a tab, with its Einführung, its task families (mapped
 * along what builds on what) and its exams. What a content pack (content/<subject>/subject.ts)
 * gives the app.
 */
export interface Subject {
  id: string;
  /** The pack's version, raised with every release of its lessons (for its manifest and debug mode). */
  version: string;
  title: Localized;
  /**
   * The languages its texts are written in, and its lessons' unless one says otherwise; both if
   * not given. A text is shown in the other language where it lacks the learner's.
   */
  languages?: Language[];
  /** A line or two under the title on its start page: what the subject covers. */
  intro: Localized;
  introduction: WorksheetGenerator[];
  worksheets: WorksheetGenerator[];
  exams: ExamGenerator[];
  /**
   * Its info cards, every one its lessons and exams link, in the order its Formelsammlung lists
   * them within a chapter (the chapters follow the milestones of the lessons that link a card).
   */
  cards?: InfoCard[];
  /**
   * The task families each family builds on, only the nearest: what those build on is implied. A
   * family is offered, not forced, once those are done; one not named here builds on none.
   */
  buildsOn: Record<string, string[]>;
  /** Its own badges, for groups of its families done. */
  milestones: Milestone[];
  /** How its world map looks: drawn from a seed of its lessons in this style. */
  world: WorldStyle;
  /** What its four levels are called and ask of the learner (1 the most guided, 4 the exam). */
  levels: [LevelText, LevelText, LevelText, LevelText];
  /** The aids its figure draws by itself, which the learner may switch off under "Anpassen"; none if not given. */
  aids?: Aid[];
  /** Still being made: its tab, and links to it, only with the test tools on. */
  debugOnly?: boolean;
}

/** The languages `lesson` (a lesson or exam of `subject`) is written in: its own, else the subject's, else both. */
export const languagesOf = (subject: Pick<Subject, 'languages'>, lesson?: { languages?: Language[] }): readonly Language[] =>
  lesson?.languages ?? subject.languages ?? LANGUAGES;

/** A level as a subject names it, and what it asks of the learner. */
export interface LevelText {
  name: Localized;
  meaning: Localized;
}

/** A subject's own badge: earned when its families are done (those that have a lesson). */
export interface Milestone {
  id: string;
  sign: string;
  title: Localized;
  how: Localized;
  families: string[];
}

/** The world styles: a subject chooses one. */
export type WorldStyle = 'islands' | 'trail' | 'circuit' | 'plot' | 'schematic';

/**
 * How much the learner does alone (design/exercise-types.md § C): 1 the most guided … 4 the exam;
 * a subject names them.
 */
export type Level = 1 | 2 | 3 | 4;

/**
 * The aids a circuit figure draws by itself; each one switched off is the learner's to work out:
 * the junctions, the reference directions of the currents and voltages, the loops, and the
 * engine's working (the equations, the matrix and its steps).
 */
export type Aid = 'junctions' | 'currentArrows' | 'voltageArrows' | 'loops' | 'working';

/** The devices a station may be offered on. */
export type Device = 'desktop' | 'tablet' | 'phone';

/** The places of the page a spotlight can point at (the app knows where each is). */
export type Place =
  | 'task'
  | 'figure'
  | 'frameLabel'
  | 'tools'
  | 'tool-current'
  | 'tool-voltage'
  | 'tool-junction'
  | 'tool-loop'
  | 'tool-erase'
  | 'zoom'
  | 'try'
  | 'question'
  | 'input'
  | 'check'
  | 'tips'
  | 'solution'
  | 'clip'
  | 'slider'
  | 'chips'
  | 'newTask'
  | 'given'
  | 'palette'
  | 'canvas'
  | 'next';

/**
 * What the learner did on the station open: took a part from the editor's palette, placed one in
 * its drawing, chose a tool above the figure that one of its spotlights points at, pressed
 * "Prüfen", got it right (or saw the solution).
 */
export type Moment = 'grabbed' | 'placed' | 'chosen' | 'checked' | 'done';

/** A part of the page to point at while a station is open, and what to say about it. */
export interface Spotlight {
  place: Place;
  text: Localized;
  /** Shown only once this happened. */
  from?: Moment;
  /** Put away by itself once this happened. */
  until?: Moment;
  /** Shown only once the figure has this many of the learner's marks, such as one arrow per branch. */
  marks?: number;
}
