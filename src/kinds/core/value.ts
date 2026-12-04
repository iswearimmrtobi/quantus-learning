import { api, ApiError } from '@quantus/api';
import type { Point } from '@quantus/schematic/geometry';
import { CLIPS } from '../../clips';
import type { ValueCheck, Verdict } from '../../worksheet/model';
import type { Context } from '../context';
import type { StationKindDef } from '../registry';
import { euros, leadingNumber, normalized, rounded, significant, typedValue, type Expected } from './numbers';

/**
 * Where a value check (A10, A14, A22) takes its value from: a fixed one written in the task
 * (`expected`), or what a figure works out (a part's quantity, a resistance between terminals, …).
 * A figure brings its own sources; the first that `has` a check gives its value.
 */
export interface ValueSource {
  has(check: ValueCheck): boolean;
  expected(check: ValueCheck, context: Context): Promise<Expected | null>;
  /** In an exam: the value as the learner's own wrong earlier results make it (Folgefehler). */
  carried?(check: ValueCheck, context: Context): Promise<Expected | null>;
  /** The check with every part it refers to named by `to`, and every point moved by `at`. */
  rename?(check: ValueCheck, to: (id: string) => string, at: (p: Point) => Point): ValueCheck;
}

/** A value written in the task, LaTeX with its unit. */
export const fixedSource: ValueSource = {
  has: (check) => check.expected !== undefined,
  async expected(check) {
    const value = await api.evaluate(check.expected!);
    return { result: check.expected!, value: value.value, unit: value.unit };
  },
};

/** Values checked against the sources: what a check asks for, and the check of an answer. */
export interface ValueChecker {
  /** What `wanted` asks for, as the engine has it; null while it cannot be worked out. */
  expectedOf(wanted: ValueCheck, context: Context): Promise<Expected | null>;
  /**
   * Checks `answer` (a number with a unit) against what `wanted` asks for. Quantus divides the two:
   * a right answer leaves a plain number close to 1, whatever prefixes the units carry. A wrong one
   * gets the likeliest diagnosis: no unit, the wrong quantity, the sign, a prefix, rounding, or the
   * value of another station.
   */
  check(answer: string, wanted: ValueCheck, context: Context): Promise<Verdict>;
  rename(wanted: ValueCheck, to: (id: string) => string, at: (p: Point) => Point): ValueCheck;
}

export function valueChecker(sources: ValueSource[]): ValueChecker {
  const sourceOf = (wanted: ValueCheck) => sources.find((source) => source.has(wanted));
  const expectedOf = async (wanted: ValueCheck, context: Context) => (await sourceOf(wanted)?.expected(wanted, context)) ?? null;

  async function check(answer: string, wanted: ValueCheck, context: Context): Promise<Verdict> {
    const typed = answer;
    answer = normalized(wanted.currency ? euros(answer) : answer);
    const expected = await expectedOf(wanted, context);
    if (!expected?.result) return { kind: 'waiting' };
    let given;
    try {
      given = await api.evaluate(answer);
    } catch (error) {
      return { kind: 'unreadable', reason: error instanceof ApiError ? error.message : String(error) };
    }
    const ratioTo = async (other: string) => {
      const ratio = await api.evaluate(`\\frac{${answer}}{${other}}`);
      // A plain number has the dimension `one`; anything else is another quantity.
      return ratio.dimension === 'one' ? Number(ratio.value) : null;
    };
    const ratio = await ratioTo(expected.result);
    if (ratio === null) return { kind: given.dimension === 'one' ? 'noUnit' : 'dimension' };

    const near = (r: number) => (wanted.factor ? r >= 1 / wanted.factor && r <= wanted.factor : Math.abs(r - 1) <= (wanted.tolerance ?? 0.01));
    const size = Math.abs(ratio);
    const unitAsked = async () => !!wanted.unit && (await api.evaluate(`1\\,${normalized(wanted.unit)}`)).unit !== given.unit;
    if (near(size)) {
      if (wanted.signed && ratio < 0) return { kind: 'sign' };
      if (await unitAsked()) return { kind: 'unitAsked', unit: wanted.unit! };
      return { kind: 'right' };
    }
    // Worked out right from the learner's own wrong result of an earlier part, it counts.
    const carried = context.carried;
    if (carried) {
      const own = await sourceOf(wanted)?.carried?.(wanted, context);
      const r = own?.result ? await ratioTo(own.result) : null;
      if (r !== null && near(Math.abs(r)) && !(wanted.signed && r < 0) && !(await unitAsked())) return { kind: 'right', carried: carried.from };
    }
    for (const other of context.others ?? []) {
      // The same quantity asked again is no mix-up; the value before a change asked for is.
      const same = other.check.part === wanted.part && other.check.quantity === wanted.quantity && !other.check.changes === !wanted.changes;
      if (other.check === wanted || same) continue;
      const value = await expectedOf(other.check, context);
      const r = value?.result ? await ratioTo(value.result) : null;
      if (r !== null && Math.abs(Math.abs(r) - 1) <= (other.check.tolerance ?? 0.01)) return { kind: 'swapped', with: other.title };
    }
    if (near(size / 1000) || near(size * 1000)) return { kind: 'prefix' };
    const number = leadingNumber(typed);
    if (number && number.value !== 0 && significant(Math.abs(number.value) / size, number.digits) === Math.abs(number.value)) return { kind: 'rounded' };
    return { kind: 'wrong' };
  }

  const rename = (wanted: ValueCheck, to: (id: string) => string, at: (p: Point) => Point) => sourceOf(wanted)?.rename?.(wanted, to, at) ?? wanted;
  return { expectedOf, check, rename };
}

/** A10, A14, A22: a value with its unit. */
export const valueKind = (values: ValueChecker): StationKindDef<'value', string> => ({
  type: 'value',
  code: 'A10',
  group: 'core',
  empty: () => '',
  ready: (_, answer) => typeof answer === 'string' && answer.trim() !== '',
  check: (wanted, answer, context) => values.check(answer, wanted, context),
  async rightAnswer(wanted, context, language) {
    const expected = await values.expectedOf(wanted, context);
    if (wanted.currency) return rounded(expected, language)?.replace('{,}', ',') ?? null;
    if (!wanted.unit || !expected?.value) return typedValue(expected);
    // In the unit the station asks for: kWh, not J.
    const ratio = await api.evaluate(`\\frac{${expected.result}}{1\\,${normalized(wanted.unit)}}`);
    return `${Number(Number(ratio.value).toPrecision(6))} ${wanted.unit}`;
  },
  async solutionValue(wanted, _, context, language) {
    const value = rounded(await values.expectedOf(wanted, context), language);
    return value && wanted.currency ? `${value}\\,€` : value;
  },
  clips: () => [CLIPS.value],
  rename: (wanted, to, at) => ({ ...values.rename(wanted, to, at), type: 'value' }) as typeof wanted,
});
