import type { ChoiceOption, LogicFunction } from '@sdk/checks';
import { latex, type Expr, type Notation } from '@sdk/logic';
import type { Variant } from '@sdk/model';
import type { Random } from '@sdk/random';
import type { Both } from '@sdk/text';

/** Helpers the lessons of the digital pack share. */

/** The inputs of two, three and four variables, most significant first. */
export const VARS2 = ['b', 'a'];
export const VARS3 = ['c', 'b', 'a'];
export const VARS4 = ['d', 'c', 'b', 'a'];

/** A text in both languages. */
export const t = (en: string, de: string): Both => ({ en, de });

/** One variant of what is given: the lesson draws everything itself. */
export const ANY: Variant[] = [{ id: 'any', label: { en: 'Drawn at random', de: 'Zufällig gezogen' } }];

/** An expression as LaTeX in the course's notation (∧ ∨ ¬). */
export const tex = (e: Expr, notation: Notation = 'logic') => latex(e, notation);

/** `$…$` around an expression, for a text. */
export const math = (e: Expr | string) => `$${typeof e === 'string' ? e : tex(e)}$`;

/** The name of a function as LaTeX: `f(c, b, a)`. */
export const signature = (f: LogicFunction) => `${f.name ?? 'f'}(${f.inputs.join(', ')})`;

/** A list in words: `a, b and c` / `a, b und c`. */
export const listed = (items: string[], language: 'en' | 'de') =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} ${language === 'de' ? 'und' : 'and'} ${items[items.length - 1]}`;

/**
 * The options of a choice: the right one and the wrong ones, each wrong one with why, in an
 * order drawn from `random`, their ids o1, o2, … in the order shown.
 */
export function options(random: Random, right: Both, wrong: { text: Both; why: Both }[]): ChoiceOption[] {
  const all: Omit<ChoiceOption, 'id'>[] = [{ text: right, right: true }, ...wrong.map((w) => ({ text: w.text, why: w.why }))];
  return random.shuffle(all).map((o, k) => ({ id: `o${k + 1}`, ...o }));
}

/** The rows of a table as `0, 3, 5`. */
export const rowList = (rows: number[]) => rows.join(', ');
