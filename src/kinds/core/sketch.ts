import { api } from '@quantus/api';
import { sketchWrong } from '../../worksheet/answers';
import type { StationKindDef } from '../registry';

/** The values of the function `latex` of `x` at each of `xs`, as the analysis mode's table has them. */
export async function curveAt(latex: string, xs: number[]): Promise<number[] | null> {
  try {
    const values = [];
    for (const x of xs) {
      const table = await api.valueTable(latex, String(x), String(x), '1');
      values.push(table.rows[0]?.yValue ?? NaN);
    }
    return values;
  } catch {
    return null;
  }
}

/** A20: a graph sketched by dragging a point at each of `xs`. */
export const sketchKind: StationKindDef<'sketch', Record<string, string>> = {
  type: 'sketch',
  code: 'A20',
  group: 'core',
  empty(wanted) {
    // Every point starts in the middle of the y-axis.
    const middle = String(Number(((wanted.plot.y.min + wanted.plot.y.max) / 2).toPrecision(6)));
    return Object.fromEntries(wanted.xs.map((_, k) => [k, middle]));
  },
  ready: (wanted, ys) => wanted.xs.every((_, k) => ys[k] !== undefined),
  async check(wanted, answer) {
    const ys = wanted.xs.map((_, k) => Number(answer[k]));
    const curve = await curveAt(wanted.plot.latex, wanted.xs);
    if (!curve) return { kind: 'waiting' };
    const wrong = sketchWrong(ys, curve, wanted.tolerance, wanted.plot.y.max - wanted.plot.y.min);
    return wrong.length ? { kind: 'some', wrong } : { kind: 'right' };
  },
};
