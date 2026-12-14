import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D22 Kanonische DNF und Minterme: a car park's "full" sign, lit by a rule over three sensors.
 * Each scenario gives the rule in words and as an expression of c, b, a (LaTeX).
 */

export interface Scenario {
  id: string;
  rule: Both;
  expression: string;
}

const SENSORS: Both = {
  en: 'A car park has three decks, each with a sensor that says it is full: $c$ the top deck, $b$ the middle one, $a$ the ground floor. The sign “FULL” at the entrance lights, $v = 1$,',
  de: 'Ein Parkhaus hat drei Ebenen, jede mit einem Sensor, der meldet, dass sie voll ist: $c$ die oberste, $b$ die mittlere, $a$ das Erdgeschoss. Das Schild „BESETZT“ an der Einfahrt leuchtet, $v = 1$,',
};

const rule = (en: string, de: string): Both => ({ en: `${SENSORS.en} ${en}`, de: `${SENSORS.de} ${de}` });

export default scenarios<Scenario>([
  {
    id: 'two-decks',
    rule: rule('when at least two decks are full.', 'wenn mindestens zwei Ebenen voll sind.'),
    expression: 'c \\land b \\lor c \\land a \\lor b \\land a',
  },
  {
    id: 'ground-floor',
    rule: rule(
      'when the ground floor is full and at least one of the decks above is full too.',
      'wenn das Erdgeschoss voll ist und mindestens eine der Ebenen darüber auch.',
    ),
    expression: 'a \\land (c \\lor b)',
  },
  {
    id: 'top-closed',
    rule: rule(
      'when the two lower decks are full; the top deck does not count, it is for permit holders only.',
      'wenn die beiden unteren Ebenen voll sind; die oberste zählt nicht, sie ist nur für Dauerparker.',
    ),
    expression: 'b \\land a',
  },
]);
