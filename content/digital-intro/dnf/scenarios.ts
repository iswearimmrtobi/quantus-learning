import { scenarios } from '@sdk/scenarios';

/**
 * D21 Disjunktive Normalform: the shape of an expression to be brought into a DNF, `x`, `y`, `z`
 * standing for the inputs drawn; `bars` when it needs De Morgan first.
 */

export interface Scenario {
  id: string;
  expression: string;
  bars: boolean;
}

export default scenarios<Scenario>([
  { id: 'two-sums', expression: '(x \\lor y) \\land (\\lnot x \\lor z)', bars: false },
  { id: 'sum-and-literal', expression: '(x \\lor \\lnot y) \\land z \\lor y \\land \\lnot z', bars: false },
  { id: 'bar-over-sum', expression: '\\overline{x \\lor \\lnot y} \\lor x \\land z', bars: true },
  { id: 'bar-over-product', expression: '\\overline{x \\land y} \\land (y \\lor z)', bars: true },
]);
