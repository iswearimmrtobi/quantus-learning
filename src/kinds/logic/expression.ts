import type { ExpressionForm } from '@sdk/checks';
import { failureOf, logicTask, outputName, sceneOf } from '../../engine/logic';
import type { Verdict } from '../../worksheet/model';
import type { StationKindDef } from '../registry';
import { logicVerdict } from './common';

/** The expression without a name in front (`f = …`, `y(c,b,a) = …`): the engine reads the body. */
export const body = (latex: string) => latex.replace(/^\s*[^=]*=(?!=)/, '').trim() || latex.trim();

/**
 * A31: an expression, or a list of minterms or maxterms, for the function: equal to it (the rows
 * where it is not), then in the form asked.
 */
export const expressionKind: StationKindDef<'expression', string> = {
  type: 'expression',
  code: 'A31',
  group: 'logic',
  empty: () => '',
  ready: (_, latex) => latex.trim() !== '',
  async check(check, latex): Promise<Verdict> {
    const f = check.function;
    let result;
    try {
      result = await logicTask(sceneOf(f), { kind: 'checkExpression', output: outputName(f), latex: body(latex), form: check.form });
    } catch (failure) {
      return { kind: 'unreadable', reason: failureOf(failure) };
    }
    if (result.equal === false) {
      const rows = result.rows;
      return logicVerdict(['expression'], rows.length === 1 ? 'expr.row' : 'expr.rows', { rows: rows.join(', ') });
    }
    if (result.formOk === false) return logicVerdict(['expression'], `expr.form.${check.form satisfies ExpressionForm}`);
    return { kind: 'right' };
  },
  rightAnswer: (check) => check.example,
};
