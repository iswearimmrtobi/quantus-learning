import type { ChoiceOption, LogicFunction } from '@sdk/checks';
import { latex, type Expr, type Notation } from '@sdk/logic';
import type { Station, Variant } from '@sdk/model';
import { hints, type HintText } from '@sdk/builders';
import type { Random } from '@sdk/random';
import type { Both } from '@sdk/text';

/** Helpers the lessons of the digital pack share. */

/** The inputs of two, three and four variables, most significant first. */
export const VARS2 = ['b', 'a'];
export const VARS3 = ['c', 'b', 'a'];
export const VARS4 = ['d', 'c', 'b', 'a'];

/** The word before every task sheet of the pack. */
export const INTRO: Both = {
  en: 'Work it out on paper and enter it here, step by step. Help comes in stages: a thought prompt, then a hint, then the approach.',
  de: 'Arbeite es auf Papier aus und trag es hier ein, Schritt für Schritt. Hilfe gibt es in Stufen: erst ein Denkanstoß, dann ein Hinweis, dann der Ansatz.',
};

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

/** What a choice station of the pack takes: its right answer, the wrong ones with why, its help. */
export interface ChoiceSpec extends Omit<Station, 'kind' | 'check' | 'hints' | 'solution'> {
  right: Both;
  wrong: { text: Both; why: Both }[];
  hints: [HintText, HintText, HintText];
  solution: Both;
}

/** A6: one right option among wrong ones, in an order drawn from `random`. */
export function choiceStation(random: Random, o: ChoiceSpec): Station {
  const { right, wrong, hints: help, ...rest } = o;
  return { ...rest, kind: 'A6', check: { type: 'choice', options: options(random, right, wrong) }, hints: hints(...help) };
}
