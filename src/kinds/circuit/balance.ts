import { BALANCE, cellsVerdict } from '../../worksheet/answers';
import type { Verdict } from '../../worksheet/model';
import type { Context } from '../context';
import { rounded, typedValue } from '../core/numbers';
import type { ValueChecker } from '../core/value';
import type { StationKindDef } from '../registry';
import { balancesOf } from './solve';

/** A13: the power the sources give and the power taken, which must be equal. */
export function balanceKind(values: ValueChecker): StationKindDef<'balance', Record<string, string>> & { checkBalance(answer: Record<string, string>, context: Context): Promise<Verdict> } {
  async function checkBalance(answer: Record<string, string>, context: Context): Promise<Verdict> {
    const ways = await balancesOf(context);
    if (!ways) return { kind: 'waiting' };
    let first: Verdict | null = null;
    for (const way of ways) {
      const cells: Record<string, Verdict> = {};
      for (const key of BALANCE) cells[key] = await values.check(answer[key] ?? '', { expected: way[key] }, { ...context, others: [] });
      const verdict = cellsVerdict(cells);
      if (verdict.kind === 'right') return verdict;
      first ??= verdict;
    }
    return first!;
  }
  return {
    type: 'balance',
    code: 'A13',
    group: 'circuit',
    checkBalance,
    empty: () => ({}),
    ready: (_, sums) => BALANCE.every((key) => sums[key]?.trim()),
    check: (_, sums, context) => checkBalance(sums, context),
    async rightAnswer(_, context) {
      const way = (await balancesOf(context))?.[0];
      if (!way) return null;
      const typed = async (latex: string) => typedValue(await values.expectedOf({ expected: latex }, context)) ?? '';
      return { generated: await typed(way.generated), consumed: await typed(way.consumed) };
    },
    async solutionValue(_, __, context, language) {
      const ways = await balancesOf(context);
      return ways ? `\\sum P_{\\mathrm{gen}} = ${rounded(await values.expectedOf({ expected: ways[0].generated }, context), language)} = \\sum P_{\\mathrm{cons}}` : null;
    },
  };
}
