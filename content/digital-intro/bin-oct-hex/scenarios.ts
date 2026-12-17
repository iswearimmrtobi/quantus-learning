import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D9 Binär, oktal, hexadezimal: a word of `bits` bits that a device shows in one base and the
 * learner writes in two others, by grouping bits: four for a hexadecimal digit, three for an octal
 * one. `{shown}` stands for the word as the text shows it.
 */

export interface Scenario {
  id: string;
  bits: number;
  /** The base the text shows the word in, and the two it is written in, in order. */
  shown: number;
  asked: [number, number];
  text: Both;
  /** Shows the word as file permissions, rwx for 1 and - for 0. */
  permissions?: boolean;
  /** The word's value, if it is not drawn (an exam's). */
  value?: number;
}

export default scenarios<Scenario>([
  {
    id: 'mac',
    bits: 8,
    shown: 16,
    asked: [2, 8],
    text: {
      en: 'A network card’s MAC address is six bytes in hexadecimal. Its fourth byte is $({shown})_{16}$.',
      de: 'Die MAC-Adresse einer Netzwerkkarte sind sechs Bytes in hexadezimaler Schreibweise. Ihr viertes Byte ist $({shown})_{16}$.',
    },
  },
  {
    id: 'mac-bits',
    bits: 8,
    shown: 2,
    asked: [16, 8],
    text: {
      en: 'A network analyser shows a byte of a MAC address bit by bit: $({shown})_{2}$.',
      de: 'Ein Netzwerkanalysator zeigt ein Byte einer MAC-Adresse Bit für Bit: $({shown})_{2}$.',
    },
  },
  {
    id: 'permissions',
    bits: 9,
    shown: 2,
    asked: [8, 16],
    permissions: true,
    text: {
      en: 'A file’s permissions are nine bits: read, write, execute for its owner, its group and everyone else. They are listed as $\\texttt{{rwx}}$, that is $({shown})_{2}$.',
      de: 'Die Rechte einer Datei sind neun Bits: Lesen, Schreiben, Ausführen für ihren Besitzer, ihre Gruppe und alle anderen. Sie werden als $\\texttt{{rwx}}$ aufgelistet, also $({shown})_{2}$.',
    },
  },
]);
