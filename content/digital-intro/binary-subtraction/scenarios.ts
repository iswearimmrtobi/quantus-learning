import { scenarios, type Range } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D11 Binäre Subtraktion: a count in a register of `width` bits from which a number is taken
 * away. `{a}` and `{b}` stand for the count and what is taken, in decimal; what is taken may be
 * more than the count, and the register then wraps below 0.
 */

export interface Scenario {
  id: string;
  width: number;
  count: Range;
  taken: Range;
  text: Both;
}

export default scenarios<Scenario>([
  {
    id: 'vending',
    width: 8,
    count: { from: 20, to: 120, step: 1 },
    taken: { from: 5, to: 40, step: 1 },
    text: {
      en: 'A vending machine keeps the number of cans in stock in one byte. It holds {a}; the day’s sales are {b}.',
      de: 'Ein Getränkeautomat speichert die Zahl der Dosen auf Lager in einem Byte. Es sind {a}; der Tagesverkauf beträgt {b}.',
    },
  },
  {
    id: 'vending-refill',
    width: 8,
    count: { from: 3, to: 30, step: 1 },
    taken: { from: 10, to: 40, step: 1 },
    text: {
      en: 'The vending machine holds {a} cans. By mistake, a technician books {b} cans as sold.',
      de: 'Der Getränkeautomat hat {a} Dosen. Ein Techniker bucht aus Versehen {b} Dosen als verkauft.',
    },
  },
]);
