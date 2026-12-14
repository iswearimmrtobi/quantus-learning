import { scenarios } from '@sdk/scenarios';

/**
 * D19 De Morgan und Negation: the shape of the expression negated, drawn at random: how many
 * products it has and how many inputs each, its inputs and negations drawn anew for every seed.
 */

export interface Scenario {
  id: string;
  /** The inputs of each product. */
  products: number[];
}

export default scenarios<Scenario>([
  { id: 'two-by-two', products: [2, 2] },
  { id: 'two-and-one', products: [2, 1] },
  { id: 'three-products', products: [2, 2, 1] },
  { id: 'three-and-two', products: [3, 2] },
]);
