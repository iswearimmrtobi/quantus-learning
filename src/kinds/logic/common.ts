import type { LogicBit, LogicFunction, TableColumn } from '@sdk/checks';
import { logic, outputName } from '../../engine/logic';
import type { Verdict } from '../../worksheet/model';

/** The bits of row `row` of a table of `n` inputs, most significant first. */
export const rowBits = (row: number, n: number): string => row.toString(2).padStart(n, '0');

/** The number of rows of a function. */
export const rowCount = (f: LogicFunction) => 1 << f.inputs.length;

/** Whether a function has don't cares, so `–` is offered. */
export const hasDontCares = (f: LogicFunction) => f.values.includes('-');

/** A cell's next value on a tap: empty, 0, 1 (and – where don't cares are), round again. */
export function nextBit(value: string, dontCares: boolean): LogicBit {
  if (value === '0') return '1';
  if (value === '1') return dontCares ? '-' : '0';
  return '0';
}

/** Right if nothing is wrong, else the logic verdict with `key`. */
export function logicVerdict(wrong: string[], key: string, values?: Record<string, string>): Verdict {
  return wrong.length === 0 ? { kind: 'right' } : { kind: 'logic', key, values, wrong };
}

/** `n` wrong cells: one, or how many. */
export const cellsVerdict = (wrong: string[]): Verdict =>
  logicVerdict(wrong, wrong.length === 1 ? 'cells.one' : 'cells', { n: String(wrong.length) });

/**
 * The column of each expression over the inputs of `f`, worked out by the logic mode: the values
 * row by row. An expression the engine cannot read is thrown.
 */
export async function columnValues(f: LogicFunction, columns: TableColumn[]): Promise<LogicBit[][]> {
  if (columns.length === 0) return [];
  const response = await logic({
    inputs: f.inputs,
    outputs: columns.map((c, k) => ({ name: `h_{${k}}`, source: { kind: 'expression', latex: c.latex } })),
  });
  if (response.errors.length) throw new Error(response.errors[0].message);
  return response.outputs.map((o) => o.table);
}

/** The keys of a truth table's cells: `out:row` for the output, `k:row` for column k. */
export const OUTPUT = 'out';
export const cellKey = (column: string | number, row: number) => `${column}:${row}`;

export { outputName };
