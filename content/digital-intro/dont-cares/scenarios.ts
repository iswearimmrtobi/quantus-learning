import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D29 Don't Cares: a function with rows that never occur. Each scenario gives its inputs (most
 * significant first), the rows where it is 1, the rows that cannot occur, and the situation.
 */

export interface Scenario {
  id: string;
  inputs: string[];
  output: string;
  ones: number[];
  dontCares: number[];
  text: Both;
}

const BCD: Both = {
  en: 'A BCD digit 0 to 9 comes in as four bits $d\\,c\\,b\\,a$; the words 10 to 15 never occur.',
  de: 'Eine BCD-Ziffer 0 bis 9 kommt als vier Bits $d\\,c\\,b\\,a$; die Wörter 10 bis 15 kommen nie vor.',
};

const digitTest = (id: string, output: string, en: string, de: string, ones: number[]): Scenario => ({
  id,
  inputs: ['d', 'c', 'b', 'a'],
  output,
  ones,
  dontCares: [10, 11, 12, 13, 14, 15],
  text: { en: `${BCD.en} ${en}`, de: `${BCD.de} ${de}` },
});

export default scenarios<Scenario>([
  digitTest('five-or-more', 'h', 'A test lights $h = 1$ for the digits 5 to 9.', 'Ein Test zeigt $h = 1$ bei den Ziffern 5 bis 9.', [5, 6, 7, 8, 9]),
  digitTest('prime', 'p', 'A test lights $p = 1$ for the prime digits 2, 3, 5 and 7.', 'Ein Test zeigt $p = 1$ bei den Primziffern 2, 3, 5 und 7.', [2, 3, 5, 7]),
  digitTest('three-six-nine', 't', 'A test lights $t = 1$ for the digits 3, 6 and 9.', 'Ein Test zeigt $t = 1$ bei den Ziffern 3, 6 und 9.', [3, 6, 9]),
  {
    id: 'traffic-light',
    inputs: ['c', 'b', 'a'],
    output: 's',
    ones: [2, 4, 6],
    dontCares: [3, 5, 7],
    text: {
      en: 'A traffic light reports its lamps: $c$ red, $b$ yellow, $a$ green. Green never lights together with red or yellow. Cars must stop, $s = 1$, when red or yellow lights.',
      de: 'Eine Ampel meldet ihre Lampen: $c$ rot, $b$ gelb, $a$ grün. Grün leuchtet nie zusammen mit Rot oder Gelb. Autos müssen halten, $s = 1$, wenn Rot oder Gelb leuchtet.',
    },
  },
]);
