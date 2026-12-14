import type { ComponentType } from 'react';
import type { Point } from '@quantus/schematic/geometry';
import type { Clip } from '../clips';
import type { Level } from '../settings';
import type { Answer, Check, CheckType, Station, Verdict } from '../worksheet/model';
import type { View } from '../worksheet/state';
import type { Context } from './context';

/** How a station is set on a level: the view, and whether the learner draws the circuit first (A27). */
export interface LevelContext {
  view: View;
  drawing: boolean;
}

/**
 * A station kind (design/exercise-types.md § A): what its answer starts as and when it is complete,
 * how it is checked and solved, the clips that show it, and how a level changes it. Its input is
 * the kind's entry in `INPUTS` (src/kinds/inputs.tsx), apart so the logic loads without the UI.
 */
export interface StationKindDef<T extends CheckType, A extends Answer = Answer> {
  type: T;
  /** Its code in the catalogue; a kind that serves several codes (A10, A14, A22) names the first. */
  code: string;
  /**
   * Where it belongs: a core kind (src/kinds/core/) serves every subject; a circuit kind
   * (src/kinds/circuit/) works with a circuit, mostly the sheet's circuit figure; a logic kind
   * (src/kinds/logic/) with a logic function or a number, checked by the logic mode or Basis-N.
   */
  group: 'core' | 'circuit' | 'logic';
  /** The first level it is asked on. */
  fromLevel?: Level;
  /** The answer a station starts with: nothing typed or chosen. */
  empty(check: Check<T>): A;
  /** Whether `answer` is complete enough to be checked. */
  ready(check: Check<T>, answer: A): boolean;
  check(check: Check<T>, answer: A, context: Context): Promise<Verdict> | Verdict;
  /** The right answer as the learner would enter it, for the test tools' "solve"; none where there is no one answer. */
  rightAnswer?(check: Check<T>, context: Context, language: string): Promise<A | null> | A | null;
  /** The value the solution names, LaTeX, if it names one. */
  solutionValue?(check: Check<T>, answer: A | null, context: Context, language: string): Promise<string | null> | string | null;
  /** The clips "Zeig mir, wie" that show how to answer it. */
  clips?(check: Check<T>): Clip[];
  /** The station as the level and the aids leave it, or null when nothing is left to ask. */
  forLevel?(station: Station, check: Check<T>, level: LevelContext): Station | null;
  /** The check with every part it refers to named by `to`, and every point moved by `at`. */
  rename?(check: Check<T>, to: (id: string) => string, at: (p: Point) => Point): Check<T>;
  /** Answered on the figure: the marks drawn there are the answer. */
  onFigure?: boolean;
  /** Counts for nothing and is never the station to work on (A11). */
  optional?: boolean;
  /** Its answer, a circuit drawn or built, is kept as a draft until checked. */
  keepsDraft?: boolean;
}

/** Every station kind, by the type of its check: one missing is a type error. */
export type Kinds = { [T in CheckType]: StationKindDef<T, any> };

/** What the input of a station kind gets. */
export interface InputProps<T extends CheckType = CheckType, A extends Answer = Answer> {
  /** The station's id, naming its groups of options. */
  id: string;
  check: Check<T>;
  answer: A;
  onAnswer(answer: Answer): void;
  disabled: boolean;
  context: Context;
  /** An example answer for an empty value. */
  placeholder?: string;
  /** What the last check said, to mark the items it found wrong. */
  verdict: Verdict | null;
  /** Enter in a field that takes it itself (the equation's). */
  onSubmit?(): void;
  /** The values at the parts are shown, as the settings' working: in the editor of A15 too. */
  working?: boolean;
  /** A27: whether its editor is open and the switch for it, kept by the sheet so the figure can open it too. */
  editor?: { open: boolean; onOpen(open: boolean): void };
}

/** The input of every station kind; none at all is `null`. */
export type Inputs = { [T in CheckType]: ComponentType<InputProps<T, any>> | null };
