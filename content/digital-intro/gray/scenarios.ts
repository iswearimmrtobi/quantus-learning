import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D14 Gray-Code: an encoder of `width` bits that reports its position in Gray code. `{n}` stands
 * for the position written, `{word}` for a word read.
 */

export interface Scenario {
  id: string;
  width: number;
  text: Both;
}

export default scenarios<Scenario>([
  {
    id: 'volume-knob',
    width: 4,
    text: {
      en: 'The volume knob of an amplifier has 16 positions, 0 to 15, read by a rotary encoder in 4-bit Gray code. The knob is turned to position {n}; later the encoder reports {word}.',
      de: 'Der Lautstärkeknopf eines Verstärkers hat 16 Stellungen, 0 bis 15, die ein Drehgeber im 4-Bit-Gray-Code meldet. Der Knopf wird auf Stellung {n} gedreht; später meldet der Drehgeber {word}.',
    },
  },
  {
    id: 'wind-vane',
    width: 4,
    text: {
      en: 'A wind vane reports its direction in 16 steps, 0 for north and counting clockwise, in 4-bit Gray code. It points to step {n}; an hour later it reports {word}.',
      de: 'Eine Windfahne meldet ihre Richtung in 16 Schritten, 0 für Nord und im Uhrzeigersinn gezählt, im 4-Bit-Gray-Code. Sie zeigt auf Schritt {n}; eine Stunde später meldet sie {word}.',
    },
  },
]);
