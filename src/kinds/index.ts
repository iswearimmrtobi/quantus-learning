import { CLIPS, type Clip } from '../clips';
import type { Answer, Check, CheckType, Station, Verdict } from '../worksheet/model';
import type { Context } from './context';
import type { Kinds, StationKindDef } from './registry';
import { askedKind } from './core/asked';
import { assignKind } from './core/assign';
import { choiceKind } from './core/choice';
import { componentKind } from './core/component';
import { equationKind } from './core/equation';
import { givenKind } from './core/given';
import { orderKind } from './core/order';
import { ownKind } from './core/own';
import { sketchKind } from './core/sketch';
import { fixedSource, valueChecker, valueKind } from './core/value';
import { balanceKind } from './circuit/balance';
import { buildKind } from './circuit/build';
import { drawKind } from './circuit/draw';
import { circuitRules } from './circuit/equation';
import { faultKind } from './circuit/fault';
import { arrowsKind, junctionsKind, loopsKind } from './circuit/marks';
import { modelKind } from './circuit/model';
import { reduceKind } from './circuit/reduce';
import { signsKind } from './circuit/signs';
import { tableKind } from './circuit/table';
import { tendencyKind } from './circuit/tendency';
import { CIRCUIT_VALUE_SOURCES } from './circuit/values';
import { bitRowKind } from './logic/bitRow';
import { expressionKind } from './logic/expression';
import { gatesKind } from './logic/gates';
import { kvBlocksKind, kvFillKind } from './logic/kv';
import { numberKind } from './logic/number';
import { qmcTableKind } from './logic/qmc';
import { termsKind } from './logic/terms';
import { truthTableKind } from './logic/truthTable';

/** Values from the task, or worked out on the circuit figure. */
export const VALUES = valueChecker([fixedSource, ...CIRCUIT_VALUE_SOURCES]);

export const EQUATION = equationKind([circuitRules]);
export const TABLE = tableKind(VALUES);
export const BALANCE_KIND = balanceKind(VALUES);

/** Every station kind, by the type of its check: the core kinds, those of the circuit figure, the logic kinds. */
export const KINDS: Kinds = {
  value: valueKind(VALUES),
  own: ownKind(VALUES),
  choice: choiceKind,
  order: orderKind,
  component: componentKind,
  sketch: sketchKind,
  assign: assignKind,
  given: givenKind,
  asked: askedKind,
  equation: EQUATION,
  model: modelKind,
  draw: drawKind,
  tendency: tendencyKind,
  arrows: arrowsKind,
  junctions: junctionsKind,
  loops: loopsKind,
  signs: signsKind,
  table: TABLE,
  balance: BALANCE_KIND,
  reduce: reduceKind,
  fault: faultKind,
  build: buildKind,
  truthTable: truthTableKind,
  number: numberKind,
  kvFill: kvFillKind,
  kvBlocks: kvBlocksKind,
  expression: expressionKind,
  terms: termsKind,
  qmcTable: qmcTableKind,
  gates: gatesKind,
  bitRow: bitRowKind,
};

/** The kind of a check, taking any check of it. */
export const kindOf = (type: CheckType) => KINDS[type] as unknown as StationKindDef<CheckType>;

/** The answer a station starts with: nothing typed or chosen. */
export const emptyAnswer = (check: Check): Answer => kindOf(check.type).empty(check);

/**
 * `saved` if it is an answer of the kind `check` takes, else the empty one: a station asked another
 * way on another level (A5 chips, then typed lines) starts afresh.
 */
export function answerFor(check: Check, saved: Answer | null | undefined): Answer {
  const empty = emptyAnswer(check);
  if (saved === null || saved === undefined) return empty;
  return typeof saved === typeof empty && Array.isArray(saved) === Array.isArray(empty) ? saved : empty;
}

/** Whether `answer` is complete enough to be checked. */
export const ready = (check: Check, answer: Answer): boolean => kindOf(check.type).ready(check, answer);

/** Checks a station's answer, whatever its kind. */
export const checkStation = async (wanted: Check, answer: Answer, context: Context): Promise<Verdict> => kindOf(wanted.type).check(wanted, answer, context);

/**
 * The right answer of a station as the learner would enter it, for the test tools' "solve": the
 * value typed, the lines of Gegeben and Gesucht, the options and tendencies chosen. Null where the
 * answer is on the figure (arrows, junctions, loops) or there is no one answer to give.
 */
export const rightAnswer = async (wanted: Check, context: Context, language: string): Promise<Answer | null> =>
  (await kindOf(wanted.type).rightAnswer?.(wanted, context, language)) ?? null;

/** The value the solution of a station names, LaTeX, if it names one. */
export const solutionValue = async (wanted: Check, answer: Answer | null, context: Context, language: string): Promise<string | null> =>
  (await kindOf(wanted.type).solutionValue?.(wanted, answer, context, language)) ?? null;

/** The stations answered on the figure: the marks drawn there are the answer. */
export const onFigure = (check: Check) => !!kindOf(check.type).onFigure;

/** The clips that show how to answer `station`. */
export function clipsOf(station: Station): Clip[] {
  if (station.clips) return station.clips.map((id) => CLIPS[id]);
  if (station.slider) return [CLIPS.slider];
  return kindOf(station.check.type).clips?.(station.check) ?? [];
}
