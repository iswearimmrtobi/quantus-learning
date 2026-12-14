import { scenarios, type Range } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D10 Binäre Addition: a counter of `width` bits that adds a number to its count, and wraps past
 * its largest value. `{a}` and `{b}` stand for the count and what is added, in decimal.
 */

export interface Scenario {
  id: string;
  width: number;
  count: Range;
  added: Range;
  text: Both;
}

export default scenarios<Scenario>([
  {
    id: 'step-counter',
    width: 8,
    count: { from: 120, to: 240, step: 1 },
    added: { from: 15, to: 90, step: 1 },
    text: {
      en: 'A pedometer counts steps in one byte, an 8-bit register. It holds {a}; the next minute adds {b} steps.',
      de: 'Ein Schrittzähler zählt Schritte in einem Byte, einem 8-Bit-Register. Er steht auf {a}; die nächste Minute bringt {b} Schritte dazu.',
    },
  },
  {
    id: 'dice-counter',
    width: 4,
    count: { from: 4, to: 13, step: 1 },
    added: { from: 2, to: 6, step: 1 },
    text: {
      en: 'A board game keeps a player’s points in a 4-bit counter. It holds {a}; the dice add {b}.',
      de: 'Ein Brettspiel hält die Punkte einer Spielerin in einem 4-Bit-Zähler. Er steht auf {a}; der Würfel bringt {b} dazu.',
    },
  },
]);
