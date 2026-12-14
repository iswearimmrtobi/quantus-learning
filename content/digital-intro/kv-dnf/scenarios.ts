import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D27 Minimale DNF im KV-Diagramm: a function given by the rows where it is 1, over `inputs`
 * (most significant first), and the situation it comes from.
 */

export interface Scenario {
  id: string;
  inputs: string[];
  output: string;
  ones: number[];
  text: Both;
}

const SEGMENT: Both = {
  en: 'A display shows the digits 0 to 7 on seven segments, the digit coming in as three bits $c\\,b\\,a$.',
  de: 'Eine Anzeige zeigt die Ziffern 0 bis 7 auf sieben Segmenten, die Ziffer kommt als drei Bits $c\\,b\\,a$.',
};

const segment = (name: string, en: string, de: string, ones: number[]): Scenario => ({
  id: `segment-${name}`,
  inputs: ['c', 'b', 'a'],
  output: name,
  ones,
  text: { en: `${SEGMENT.en} Segment $${name}$ (${en}) lights for the digits ${ones.join(', ')}.`, de: `${SEGMENT.de} Segment $${name}$ (${de}) leuchtet bei den Ziffern ${ones.join(', ')}.` },
});

export default scenarios<Scenario>([
  segment('e', 'bottom left', 'unten links', [0, 2, 6]),
  segment('f', 'top left', 'oben links', [0, 4, 5, 6]),
  segment('g', 'the middle bar', 'der Mittelbalken', [2, 3, 4, 5, 6]),
  segment('d', 'the bottom bar', 'der untere Balken', [0, 2, 3, 5, 6]),
  {
    id: 'vending',
    inputs: ['d', 'c', 'b', 'a'],
    output: 'v',
    ones: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    text: {
      en: 'A vending machine sells a drink for 2.50 €. $d$: a card payment is approved. $c\\,b\\,a$: the coins inserted, in steps of 50 cents, as a binary number (0 to 3.50 €). It releases the drink, $v = 1$, when the card payment is approved or the coins make at least 2.50 €.',
      de: 'Ein Automat verkauft ein Getränk für 2,50 €. $d$: Eine Kartenzahlung ist bestätigt. $c\\,b\\,a$: die eingeworfenen Münzen in Schritten von 50 Cent als Binärzahl (0 bis 3,50 €). Er gibt das Getränk aus, $v = 1$, wenn die Kartenzahlung bestätigt ist oder die Münzen mindestens 2,50 € ergeben.',
    },
  },
]);
