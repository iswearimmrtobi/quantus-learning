import type { StationKindDef } from '../registry';
import { cellKey, cellsVerdict, columnValues, OUTPUT, rowCount } from './common';

/** The cells the learner fills: every column cell, row by row, but those `given`. */
export function openCells(check: { function: { inputs: string[] }; columns?: unknown[]; given?: string[] }): string[] {
  const rows = 1 << check.function.inputs.length;
  const columns = [...(check.columns ?? []).map((_, k) => String(k)), OUTPUT];
  const given = new Set(check.given ?? []);
  return columns.flatMap((column) => Array.from({ length: rows }, (_, row) => cellKey(column, row))).filter((key) => !given.has(key));
}

/** A25: a truth table's output column, and the columns in between when asked, filled with 0, 1 or –. */
export const truthTableKind: StationKindDef<'truthTable', Record<string, string>> = {
  type: 'truthTable',
  code: 'A25',
  group: 'logic',
  empty: () => ({}),
  ready: (check, cells) => openCells(check).every((key) => !!cells[key]),
  async check(check, cells) {
    const right = await rightCells(check);
    return cellsVerdict(openCells(check).filter((key) => cells[key] !== right[key]));
  },
  rightAnswer: (check) => rightCells(check),
  /** Guided (level 1): the output's even rows filled already, unless the lesson gives its own. */
  forLevel(station, check, { view }) {
    if (view.level > 1 || check.given) return station;
    const given = Array.from({ length: 1 << check.function.inputs.length }, (_, row) => row)
      .filter((row) => row % 2 === 0)
      .map((row) => cellKey(OUTPUT, row));
    return { ...station, check: { ...check, given } };
  },
};

/** Every cell of the table as it is right. */
async function rightCells(check: { function: { inputs: string[]; values: string[] }; columns?: { latex: string }[] }): Promise<Record<string, string>> {
  const f = check.function as Parameters<typeof columnValues>[0];
  const cells: Record<string, string> = {};
  const columns = await columnValues(f, check.columns ?? []);
  for (let row = 0; row < rowCount(f); row++) {
    columns.forEach((values, k) => (cells[cellKey(k, row)] = values[row]));
    cells[cellKey(OUTPUT, row)] = f.values[row];
  }
  return cells;
}
