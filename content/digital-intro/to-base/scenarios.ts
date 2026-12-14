import { scenarios, type Range } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D8 Von dezimal in eine Basis B: a decimal value that a device needs in another base. Each
 * scenario gives the base, the digits it is written with (the word width in bits for binary), the
 * range its value is drawn from and the text, `{value}` where the decimal value stands.
 */

export interface Scenario {
  id: string;
  base: number;
  places: number;
  /** The word width in bits, for a binary register. */
  width?: number;
  values: Range;
  text: Both;
}

export default scenarios<Scenario>([
  {
    id: 'colour',
    base: 16,
    places: 2,
    values: { from: 30, to: 250, step: 1 },
    text: {
      en: 'A web page’s colour gives each channel as two hexadecimal digits. The red channel should be {value}.',
      de: 'Eine Webseitenfarbe gibt jeden Kanal als zwei Hexadezimalziffern an. Der Rotkanal soll {value} sein.',
    },
  },
  {
    id: 'register',
    base: 2,
    places: 8,
    width: 8,
    values: { from: 20, to: 250, step: 1 },
    text: {
      en: 'A microcontroller’s timer is set by writing a byte into its register, bit by bit. It should count to {value}.',
      de: 'Der Timer eines Mikrocontrollers wird eingestellt, indem man ein Byte Bit für Bit in sein Register schreibt. Er soll bis {value} zählen.',
    },
  },
  {
    id: 'register-octal',
    base: 8,
    places: 3,
    values: { from: 70, to: 500, step: 1 },
    text: {
      en: 'An old controller takes its settings in octal, three digits. The speed should be {value}.',
      de: 'Eine alte Steuerung nimmt ihre Einstellungen oktal, drei Ziffern. Die Drehzahlstufe soll {value} sein.',
    },
  },
]);
