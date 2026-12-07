import { api, ApiError, type EquationCheckRequest } from '@quantus/api';
import { CLIPS } from '../../clips';
import { equationVerdict } from '../../worksheet/equations';
import type { Check, Verdict } from '../../worksheet/model';
import type { Context } from '../context';
import type { StationKindDef } from '../registry';

/**
 * Equations a figure adds to what an equation station accepts (the junction and loop rules in the
 * learner's own marks), and what its quantities stand for; null while they are not there yet.
 */
export type EquationRules = (wanted: Check<'equation'>, context: Context) => Promise<{ expected: string[]; definitions: Record<string, string> } | null>;

/** `latex` written alike however it is typed: no spaces, braces or `\left`/`\right`. */
const plain = (latex: string) => latex.replace(/\\left|\\right|\\[,;:! ]|[\s{}]/g, '');

/** The sides of an equation, if it is one: two, split at its `=`. */
const sidesOf = (equation: string) => {
  const sides = equation.split('=');
  return sides.length === 2 ? sides : null;
};

/** Whether `equation` has `symbol` alone on one side. */
export const solvedFor = (equation: string, symbol: string) => !!sidesOf(equation)?.some((side) => plain(side) === plain(symbol));

/** `equation` with `symbol` alone on its left side, if it has it alone on one side. */
export function solvedForm(equation: string, symbol: string): string | null {
  const sides = sidesOf(equation);
  if (!sides) return null;
  const [left, right] = sides.map((side) => side.trim());
  if (plain(left) === plain(symbol)) return `${left} = ${right}`;
  return plain(right) === plain(symbol) ? `${right} = ${left}` : null;
}

/** The equation kind, with the rules the figures add. */
export function equationKind(rules: EquationRules[]): StationKindDef<'equation', string> & { request(wanted: Check<'equation'>, typed: string, context: Context): Promise<EquationCheckRequest | null> } {
  /** The request to check an equation against a station, or null while the figure's rules are not there yet. */
  async function request(wanted: Check<'equation'>, typed: string, context: Context): Promise<EquationCheckRequest | null> {
    const expected: string[] = [];
    let definitions: Record<string, string> = {};
    for (const rule of rules) {
      const found = await rule(wanted, context);
      if (!found) return null;
      expected.push(...found.expected);
      definitions = { ...definitions, ...found.definitions };
    }
    return { equation: typed, expected: [...expected, ...(wanted.expected ?? [])], definitions: { ...context.aliases, ...definitions, ...wanted.definitions }, values: wanted.values };
  }
  /** The first equation that holds; asked solved for a symbol, the first so solved, the symbol on the left. */
  async function first(wanted: Check<'equation'>, context: Context) {
    const expected = (await request(wanted, '', context))?.expected ?? [];
    if (!wanted.solvedFor) return expected[0] ?? null;
    for (const equation of expected) {
      const solved = solvedForm(equation, wanted.solvedFor);
      if (solved) return solved;
    }
    return null;
  }
  return {
    type: 'equation',
    code: 'A9',
    group: 'core',
    request,
    empty: () => '',
    ready: (_, typed) => typeof typed === 'string' && typed.trim() !== '',
    /** A9: the equation typed, checked by the engine against what the station accepts. */
    async check(wanted, typed, context): Promise<Verdict> {
      const found = await request(wanted, typed, context);
      if (!found) return { kind: 'waiting' };
      try {
        const verdict = equationVerdict(await api.checkEquation(found));
        if (verdict.kind === 'right' && wanted.solvedFor && !solvedFor(typed, wanted.solvedFor)) return { kind: 'notSolvedFor', symbol: wanted.solvedFor };
        return verdict;
      } catch (error) {
        return { kind: 'unreadable', reason: error instanceof ApiError ? error.message : String(error) };
      }
    },
    rightAnswer: (wanted, context) => first(wanted, context),
    solutionValue: (wanted, _, context) => first(wanted, context),
    clips: () => [CLIPS.equation],
  };
}
