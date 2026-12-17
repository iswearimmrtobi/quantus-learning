import { scenarios } from '@sdk/scenarios';

/**
 * D23 Konjunktive Normalform: the shape of an expression to be brought into a KNF, `x`, `y`, `z`
 * standing for the inputs drawn; `bars` when it needs De Morgan first.
 */

export interface Scenario {
  id: string;
  expression: string;
  bars: boolean;
}

export default scenarios<Scenario>([
  { id: 'product-or-literal', expression: 'x \\land y \\lor z', bars: false },
  { id: 'two-products', expression: 'x \\land \\lnot y \\lor \\lnot x \\land z', bars: false },
  { id: 'bar-over-product', expression: '\\overline{x \\land \\lnot y} \\land (x \\lor z)', bars: true },
  { id: 'literal-or-bar', expression: 'z \\lor \\overline{x \\lor y}', bars: true },
]);
