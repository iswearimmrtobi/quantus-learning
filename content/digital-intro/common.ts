import { outOfPlace, type ChoiceOption, type LogicFunction } from '@sdk/checks';
import { latex, not, tableOf, type Expr, type Notation } from '@sdk/logic';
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

/** A decimal number with its sign, as a learner types a signed value (Basis-N reads the sign). */
export const SIGNED_DECIMAL = { base: 10, width: 16, representation: 'twosComplement' } as const;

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

/** Every expression one step from `e`: an AND turned OR (and back), a NOT taken away or put on an input. */
export function mutants(e: Expr): Expr[] {
  switch (e.op) {
    case 'var':
      return [not(e)];
    case 'const':
      return [];
    case 'not':
      return [e.of, ...mutants(e.of).map(not)];
    default: {
      const swapped: Partial<Record<Expr['op'], Expr['op']>> = { and: 'or', or: 'and', nand: 'nor', nor: 'nand', xor: 'xnor', xnor: 'xor' };
      const own = swapped[e.op] ? [{ ...e, op: swapped[e.op] } as Expr] : [];
      const inner = e.of.flatMap((x, k) => mutants(x).map((m) => ({ ...e, of: e.of.map((y, j) => (j === k ? m : y)) }) as Expr));
      return [...own, ...inner];
    }
  }
}

/**
 * Two expressions one step from `e` that are not its function nor each other's, as LaTeX: the
 * wrong circuits of A34's choice on a phone.
 */
export function otherCircuits(random: Random, e: Expr, inputs: string[]): [string, string] {
  const seen = new Set([tableOf(e, inputs).join('')]);
  const picked: string[] = [];
  for (const m of random.shuffle(mutants(e))) {
    const table = tableOf(m, inputs).join('');
    if (seen.has(table)) continue;
    seen.add(table);
    picked.push(tex(m));
    if (picked.length === 2) return picked as [string, string];
  }
  throw new Error(`Fewer than two circuits one step from ${tex(e)}.`);
}

/** What an order station of the pack takes: the steps in their order, its help. */
export interface OrderSpec extends Omit<Station, 'kind' | 'check' | 'hints' | 'solution'> {
  steps: { id: string; text: Both }[];
  free?: [string, string][];
  hints: [HintText, HintText, HintText];
  solution: Both;
}

/** A23: the steps of a method put in order, shown out of order at first. */
export function orderStation(random: Random, o: OrderSpec): Station {
  const { steps, free, hints: help, ...rest } = o;
  const check = { type: 'order' as const, steps, ...(free ? { free } : {}), start: random.shuffle(steps.map((s) => s.id)) };
  if (!outOfPlace(check, check.start).length) check.start = [...check.start.slice(1), check.start[0]];
  return { ...rest, kind: 'A23', check, hints: hints(...help) };
}

/** `x`, `y`, `z` of a LaTeX shape replaced by `names` (the inputs drawn), LaTeX commands left alone. */
export const substitute = (latex: string, names: string[]) => latex.replace(/(?<![\\a-zA-Z])([xyz])(?![a-zA-Z])/g, (_, x: string) => names['xyz'.indexOf(x)]);
