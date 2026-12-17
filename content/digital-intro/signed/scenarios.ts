import { scenarios, type Range } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D12 Vorzeichen: VB, 1K, 2K: a device that stores negative values in a word of `width` bits.
 * `{n}` stands for the negative value written, `{word}` for a word read back.
 */

export interface Scenario {
  id: string;
  width: number;
  /** The negative value written, as its magnitude. */
  negative: Range;
  /** The value of the word read back, positive or negative. */
  read: Range;
  text: Both;
}

export default scenarios<Scenario>([
  {
    id: 'temperature',
    width: 8,
    negative: { from: 3, to: 40, step: 1 },
    read: { from: -60, to: 60, step: 1 },
    text: {
      en: 'An outdoor temperature sensor sends whole degrees Celsius in one byte. It is to send {n} °C; another reading arrives as the word {word}.',
      de: 'Ein Außentemperatursensor sendet ganze Grad Celsius in einem Byte. Er soll {n} °C senden; ein anderer Messwert kommt als Wort {word} an.',
    },
  },
  {
    id: 'lift',
    width: 4,
    negative: { from: 1, to: 5, step: 1 },
    read: { from: -6, to: 6, step: 1 },
    text: {
      en: 'A lift controller stores the floor in 4 bits; floors below ground are negative. The car is to go to floor {n}; the display gets the word {word}.',
      de: 'Eine Aufzugsteuerung speichert das Stockwerk in 4 Bits; Stockwerke unter der Erde sind negativ. Die Kabine soll ins Stockwerk {n}; die Anzeige bekommt das Wort {word}.',
    },
  },
]);
