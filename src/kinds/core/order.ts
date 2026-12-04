import { checkOrder } from '../../worksheet/answers';
import type { StationKindDef } from '../registry';

/** A23: the steps of a method put in order. */
export const orderKind: StationKindDef<'order', string[]> = {
  type: 'order',
  code: 'A23',
  group: 'core',
  empty: (wanted) => wanted.start,
  ready: (_, order) => Array.isArray(order) && order.length > 0,
  check: (wanted, order) => checkOrder(wanted, order),
  rightAnswer: (wanted) => wanted.steps.map((step) => step.id),
};
