import { cellsVerdict, tableKeys } from '../../worksheet/answers';
import type { Check, Quantity, ValueCheck, Verdict } from '../../worksheet/model';
import type { Context } from '../context';
import { rounded, typedValue } from '../core/numbers';
import type { ValueChecker } from '../core/value';
import type { StationKindDef } from '../registry';

/** The letter of a quantity. */
const LETTER: Record<Quantity, string> = { current: 'I', voltage: 'U', power: 'P', resistance: 'R' };

/** A12: the cell `part:quantity` as a value check, titled `U_{R1}` for the mix-up diagnosis. */
const cellOf = (key: string) => {
  const [part, quantity] = key.split(':') as [string, Quantity];
  const symbol = `$${LETTER[quantity]}_{\\mathrm{${part}}}$`;
  return { title: { en: symbol, de: symbol }, check: { part, quantity } as ValueCheck };
};

/** A12: U, I and P of each part, every cell checked as a value with its unit; a value of another cell is named. */
export function tableKind(values: ValueChecker): StationKindDef<'table', Record<string, string>> & { checkTable(wanted: Check<'table'>, answer: Record<string, string>, context: Context): Promise<Verdict> } {
  async function checkTable(wanted: Check<'table'>, answer: Record<string, string>, context: Context): Promise<Verdict> {
    const keys = tableKeys(wanted);
    const cells = keys.map(cellOf);
    const found: Record<string, Verdict> = {};
    for (const [k, key] of keys.entries()) found[key] = await values.check(answer[key] ?? '', cells[k].check, { ...context, others: cells });
    return cellsVerdict(found);
  }
  return {
    type: 'table',
    code: 'A12',
    group: 'circuit',
    checkTable,
    empty: () => ({}),
    ready: (wanted, cells) => tableKeys(wanted).every((key) => cells[key]?.trim()),
    check: checkTable,
    async rightAnswer(wanted, context) {
      const cells: Record<string, string> = {};
      for (const row of wanted.rows)
        for (const quantity of wanted.quantities) cells[`${row.part}:${quantity}`] = typedValue(await values.expectedOf({ part: row.part, quantity }, context)) ?? '';
      return cells;
    },
    async solutionValue(wanted, _, context, language) {
      const rows = [];
      for (const row of wanted.rows) {
        const cells = await Promise.all(wanted.quantities.map(async (quantity) => rounded(await values.expectedOf({ part: row.part, quantity }, context), language) ?? '?'));
        rows.push(`${row.symbol} & ${cells.join(' & ')}`);
      }
      const head = wanted.quantities.map((q) => LETTER[q]).join(' & ');
      return `\\begin{array}{l${'r'.repeat(wanted.quantities.length)}} & ${head} \\\\ \\hline ${rows.join(' \\\\ ')} \\end{array}`;
    },
    rename: (wanted, to) => ({ ...wanted, rows: wanted.rows.map((r) => ({ ...r, part: to(r.part) })) }),
  };
}
