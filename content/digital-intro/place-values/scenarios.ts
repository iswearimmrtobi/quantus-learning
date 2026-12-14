import { scenarios, type Range } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D7 Stellenwertsysteme: a number written in a base, read into decimal. Each scenario gives the
 * base, how many digits it shows, the range its value is drawn from, and the text, `{digits}`
 * where the number stands.
 */

export interface Scenario {
  id: string;
  base: number;
  places: number;
  values: Range;
  text: Both;
  /** What the next number means, for the last station. */
  next: Both;
}

export default scenarios<Scenario>([
  {
    id: 'sensor-hex',
    base: 16,
    places: 2,
    values: { from: 20, to: 250, step: 1 },
    text: {
      en: 'A humidity sensor sends its reading as one byte, shown in hexadecimal in the service app: $({digits})_{16}$.',
      de: 'Ein Feuchtesensor sendet seinen Messwert als ein Byte, in der Service-App hexadezimal angezeigt: $({digits})_{16}$.',
    },
    next: { en: 'The next reading is one higher.', de: 'Der nächste Messwert ist um eins höher.' },
  },
  {
    id: 'tally-five',
    base: 5,
    places: 3,
    values: { from: 26, to: 124, step: 1 },
    text: {
      en: 'A bird counter counts in fives with three counters: the first counts single birds up to 4, the second groups of 5, the third groups of 25. It shows $({digits})_{5}$.',
      de: 'Eine Vogelzählerin zählt in Fünfern mit drei Zählern: Der erste zählt einzelne Vögel bis 4, der zweite Fünfergruppen, der dritte Gruppen von 25. Sie zeigen $({digits})_{5}$.',
    },
    next: { en: 'One more bird flies past.', de: 'Ein weiterer Vogel fliegt vorbei.' },
  },
  {
    id: 'sensor-octal',
    base: 8,
    places: 3,
    values: { from: 65, to: 500, step: 1 },
    text: {
      en: 'An old machine shows its tool position in octal: $({digits})_{8}$.',
      de: 'Eine alte Maschine zeigt ihre Werkzeugposition oktal an: $({digits})_{8}$.',
    },
    next: { en: 'The tool moves one step on.', de: 'Das Werkzeug fährt einen Schritt weiter.' },
  },
]);
