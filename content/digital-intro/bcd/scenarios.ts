import { scenarios, type Range } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D15 BCD-Code: a display that gets each decimal digit as four bits. `{n}` stands for the number
 * written, `{word}` for a word read; `width` is 4 bits per digit.
 */

export interface Scenario {
  id: string;
  width: number;
  values: Range;
  text: Both;
}

export default scenarios<Scenario>([
  {
    id: 'clock',
    width: 8,
    values: { from: 10, to: 59, step: 1 },
    text: {
      en: 'A digital clock drives its two minute digits from one byte in BCD: four bits per digit. It is to show {n} minutes; at another time the byte is {word}.',
      de: 'Eine Digitaluhr steuert ihre zwei Minutenziffern aus einem Byte im BCD-Code: vier Bits je Ziffer. Sie soll {n} Minuten zeigen; zu einer anderen Zeit ist das Byte {word}.',
    },
  },
  {
    id: 'petrol-pump',
    width: 12,
    values: { from: 100, to: 999, step: 1 },
    text: {
      en: 'A petrol pump shows the price in cent with three digits, fed in BCD: 12 bits. It is to show {n} ct; for another customer it gets {word}.',
      de: 'Eine Zapfsäule zeigt den Preis in Cent mit drei Ziffern an, im BCD-Code angesteuert: 12 Bits. Sie soll {n} ct zeigen; für einen anderen Kunden bekommt sie {word}.',
    },
  },
]);
