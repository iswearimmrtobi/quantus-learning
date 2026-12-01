import type { TypedValue, Verdict, Warning } from './model';

/**
 * Typed lines (A5 typed, A28): one math field per line, `U_q = 10\,\mathrm{V}` or `I = ?`. The name
 * left of `=` is checked here against the names a quantity may take; the value right of it is
 * read by the engine.
 */

/** What is wrong with the lines; `n` counts, for "2 values are missing". */
export interface LineProblem {
  key: 'unreadable' | 'notGiven' | 'letter' | 'twice' | 'again' | 'missing';
  n?: number;
}

/** A line split at its `=`: the name and what stands right of it, both LaTeX. */
export interface SplitLine {
  name: string;
  value: string;
}

/** A line split at its one `=` outside braces; null if it has none, more than one, or an empty side. */
export function splitLine(latex: string): SplitLine | null {
  let depth = 0;
  const at: number[] = [];
  [...latex].forEach((c, k) => {
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '=' && depth === 0) at.push(k);
  });
  if (at.length !== 1) return null;
  const name = latex.slice(0, at[0]).trim();
  const value = latex.slice(at[0] + 1).trim();
  return name && value && isName(name) ? { name, value } : null;
}

/**
 * A name as plain text, so ways of typing it compare equal: `U_{\mathrm{Kl}}` and `U_{Kl}` are
 * `U_Kl`.
 */
export const plainName = (latex: string) =>
  latex
    .replace(/\\(mathrm|text|operatorname|mathit)\s*/g, '')
    .replace(/\\[,;:! ]/g, '')
    .replace(/[{}\s]/g, '');

/** The letter of a name, without its index: `U` of `U_q`. */
export const letterOf = (name: string) => plainName(name).split('_')[0];

/** A name is a letter (or a Greek one) with an index perhaps, nothing more. */
const isName = (latex: string) => /^(\\[a-zA-Z]+|[a-zA-Z])(_[a-zA-Z0-9]+)?$/.test(plainName(latex));

/** The lines that are not empty, by their index in all lines typed. */
export const filled = (lines: string[]) => lines.flatMap((line, k) => (line.trim() ? [{ line, k }] : []));

/**
 * A5 typed: the lines against the values of the text. `lines[k]` is the k-th line split (null:
 * unreadable), `matches[k]` the item its value equals by the engine (null: none). Right if every
 * value of the text has a line, each under a name its quantity may take; another index is only a
 * warning. Wrong lines are marked by their index.
 */
export function judgeGiven(items: TypedValue[], lines: { k: number; split: SplitLine | null; item: number | null }[]): Verdict {
  const problems: LineProblem[] = [];
  const wrong = new Set<string>();
  const add = (key: LineProblem['key'], k?: number, n?: number) => {
    if (!problems.some((p) => p.key === key)) problems.push(n === undefined ? { key } : { key, n });
    if (k !== undefined) wrong.add(String(k));
  };
  for (const { k, split, item } of lines) {
    if (!split) add('unreadable', k);
    else if (item === null) add('notGiven', k);
    else if (!items[item].names.some((name) => letterOf(name) === letterOf(split.name))) add('letter', k);
  }
  const readable = lines.filter((l) => l.split);
  for (const a of readable)
    for (const b of readable) {
      if (a.k >= b.k) continue;
      if (plainName(a.split!.name) === plainName(b.split!.name)) (add('twice', a.k), add('twice', b.k));
      else if (a.item !== null && a.item === b.item) (add('again', a.k), add('again', b.k));
    }
  const missing = items.filter((_, i) => !lines.some((l) => l.item === i && l.split)).length;
  if (missing) add('missing', undefined, missing);
  if (problems.length) return { kind: 'lines', problems, wrong: [...wrong] };
  const warnings: Warning[] = [];
  const names: Record<string, string> = {};
  for (const { split, item } of readable) {
    const { id, names: accepted } = items[item!];
    names[id] = split!.name;
    if (!accepted.some((name) => plainName(name) === plainName(split!.name))) warnings.push({ kind: 'otherName', name: split!.name, usual: accepted[0] });
  }
  return { kind: 'right', ...(warnings.length ? { warnings } : {}), names };
}
