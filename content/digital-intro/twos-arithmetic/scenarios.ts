import { scenarios, type Range } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D13 Zweierkomplement-Arithmetik und Überlauf: a signed value in a two's complement word of
 * `width` bits, changed by adding or subtracting another. `{a}` and `{b}` stand for the value and
 * the change (its magnitude), in decimal; the result may leave the word's range.
 */

export interface Scenario {
  id: string;
  width: number;
  operation: 'add' | 'subtract';
  value: Range;
  change: Range;
  text: Both;
}

export default scenarios<Scenario>([
  {
    id: 'drone-climb',
    width: 8,
    operation: 'add',
    value: { from: -60, to: 110, step: 1 },
    change: { from: 10, to: 60, step: 1 },
    text: {
      en: 'A drone stores its height above the take-off point in metres, in one two’s complement byte. It is at {a} m and climbs {b} m.',
      de: 'Eine Drohne speichert ihre Höhe über dem Startpunkt in Metern, in einem Byte im Zweierkomplement. Sie ist auf {a} m und steigt {b} m.',
    },
  },
  {
    id: 'drone-sink',
    width: 8,
    operation: 'subtract',
    value: { from: -100, to: 60, step: 1 },
    change: { from: 10, to: 60, step: 1 },
    text: {
      en: 'The drone flies over a quarry: its height above the take-off point may become negative. It is at {a} m and sinks {b} m.',
      de: 'Die Drohne fliegt über einen Steinbruch: Ihre Höhe über dem Startpunkt kann negativ werden. Sie ist auf {a} m und sinkt {b} m.',
    },
  },
  {
    id: 'balance',
    width: 8,
    operation: 'subtract',
    value: { from: -40, to: 100, step: 1 },
    change: { from: 20, to: 110, step: 1 },
    text: {
      en: 'A school canteen card keeps its balance in euros in one two’s complement byte, so it can go into the red. It holds {a} €; a purchase of {b} € is booked.',
      de: 'Eine Mensakarte speichert ihr Guthaben in Euro in einem Byte im Zweierkomplement, damit sie ins Minus gehen kann. Sie hat {a} €; ein Einkauf von {b} € wird gebucht.',
    },
  },
]);
