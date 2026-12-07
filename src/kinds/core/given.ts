import { api } from '@quantus/api';
import { CLIPS } from '../../clips';
import { filled, judgeGiven, letterOf, plainName, splitLine, type SplitLine } from '../../worksheet/lines';
import type { TypedValue, Verdict } from '../../worksheet/model';
import type { StationKindDef } from '../registry';
import { euros, localValue, normalized, plainValue } from './numbers';

/**
 * A5 typed: each line's value (right of `=`) matched to a value of the text by the engine, in any
 * prefix (`10000\,\mathrm{mV}` is `10\,\mathrm{V}`); then the names judged (`judgeGiven`).
 */
export async function checkGiven(items: TypedValue[], typed: string[]): Promise<Verdict> {
  const lines: { k: number; split: SplitLine | null; values: number[] }[] = [];
  for (const { line, k } of filled(typed)) {
    let split = splitLine(line);
    const values: number[] = [];
    if (split) {
      // An amount of money is compared as a plain number of euros, as Quantus knows no currency.
      const forms = { plain: normalized(split.value), money: normalized(euros(split.value)) };
      const readable = async (value: string) => !!(await api.evaluate(value).catch(() => null));
      const read = { plain: await readable(forms.plain), money: items.some((i) => i.currency) && (await readable(forms.money)) };
      if (!read.plain && !read.money) split = null;
      else
        for (let i = 0; i < items.length; i++) {
          const form = items[i].currency ? 'money' : 'plain';
          if (!read[form]) continue;
          const wanted = items[i].currency ? normalized(euros(plainValue(items[i].value))) : plainValue(items[i].value);
          const ratio = await api.evaluate(`\\frac{${forms[form]}}{${wanted}}`).catch(() => null);
          if (ratio?.dimension === 'one' && Math.abs(Number(ratio.value) - 1) <= 1e-6) values.push(i);
        }
    }
    lines.push({ k, split, values });
  }
  // Values the text gives twice (R_1 = R_2 = 47 Ω) go by name: the one the line names, else one
  // of the same letter no line names, else the first.
  const named = (i: number, name: string) => items[i].names.some((n) => plainName(n) === plainName(name));
  const taken = new Set(lines.flatMap(({ split, values }) => values.filter((i) => split && named(i, split.name))));
  const chosen = lines.map(({ k, split, values }) => {
    if (!split || !values.length) return { k, split, item: null };
    const item =
      values.find((i) => named(i, split.name)) ??
      values.find((i) => !taken.has(i) && items[i].names.some((n) => letterOf(n) === letterOf(split.name))) ??
      values[0];
    taken.add(item);
    return { k, split, item };
  });
  return judgeGiven(items, chosen);
}

/** Typed lines, one empty to start; ready with one filled. */
export const lines = {
  empty: () => [''],
  ready: (_: unknown, typed: string[]) => Array.isArray(typed) && typed.some((line) => typeof line === 'string' && line.trim() !== ''),
};

/** A5 typed (level 2 on): a line `name = value` for each value of the text. */
export const givenKind: StationKindDef<'given', string[]> = {
  type: 'given',
  code: 'A5',
  group: 'core',
  ...lines,
  check: (wanted, typed) => checkGiven(wanted.items, typed),
  rightAnswer: (wanted, _, language) => wanted.items.map((item) => `${item.names[0]} = ${localValue(item.value, language)}`),
  solutionValue: (wanted, _, __, language) => wanted.items.map((item) => `${item.names[0]} = ${localValue(item.value, language)}`).join(',\\quad '),
  clips: () => [CLIPS.given],
};
