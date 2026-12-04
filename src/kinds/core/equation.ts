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
  /** The first equation that holds. */
  const first = async (wanted: Check<'equation'>, context: Context) => (await request(wanted, '', context))?.expected[0] ?? null;
  return {
    type: 'equation',
    code: 'A9',
    request,
    empty: () => '',
    ready: (_, typed) => typeof typed === 'string' && typed.trim() !== '',
    /** A9: the equation typed, checked by the engine against what the station accepts. */
    async check(wanted, typed, context): Promise<Verdict> {
      const found = await request(wanted, typed, context);
      if (!found) return { kind: 'waiting' };
      try {
        return equationVerdict(await api.checkEquation(found));
      } catch (error) {
        return { kind: 'unreadable', reason: error instanceof ApiError ? error.message : String(error) };
      }
    },
    rightAnswer: (wanted, context) => first(wanted, context),
    solutionValue: (wanted, _, context) => first(wanted, context),
    clips: () => [CLIPS.equation],
  };
}
