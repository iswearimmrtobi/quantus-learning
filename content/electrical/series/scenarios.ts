import { scenarios, type Range } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

export interface Scenario {
  /** Its id; the generator draws the chain (DRAWS) and its change (TENDENCIES) by it. */
  id: string;
  /** What happens, before any value. */
  setting: Both;
  /** The supply's frame label. */
  source: Both;
  /**
   * Frames around parts of the chain: label, members by id. A frame around one part goes on the
   * first, at the top, where its label is clear of the wires.
   */
  frames: { id: string; label: Both; members: string[] }[];
  /** The current the scenario allows; a measured current is shown in its steps. */
  current: Range;
  /** The resistors the task leaves unknown when it gives the current (all lamps of a chain are one). */
  unknown: string[];
  /** The part whose voltage is measured, or asked for. */
  measured: string;
  /** A22: what breaks, as the start of a sentence. */
  breaks: Both;
}

export default scenarios<Scenario>([
  {
    id: 'lights',
    setting: { en: 'A string of fairy lights hangs in a window, its lamps one after another.', de: 'Eine Lichterkette hängt im Fenster, ihre Lämpchen eines hinter dem anderen.' },
    source: { en: 'Power supply', de: 'Netzteil' },
    frames: [{ id: 'lights', label: { en: 'Fairy lights', de: 'Lichterkette' }, members: ['R1', 'R2', 'R3', 'R4', 'R5'] }],
    current: { from: 0.05, to: 1, step: 0.05 }, // A
    unknown: ['R1', 'R2', 'R3', 'R4', 'R5'],
    measured: 'R1',
    breaks: { en: 'One lamp burns out', de: 'Ein Lämpchen brennt durch' },
  },
  {
    id: 'led',
    setting: {
      en: 'An LED on a supply needs a series resistor $R_v$; a fixed voltage $U_F$ drops across the LED itself.',
      de: 'Eine LED an einem Netzteil braucht einen Vorwiderstand $R_v$; an der LED selbst fällt eine feste Spannung $U_F$ ab.',
    },
    source: { en: 'Power supply', de: 'Netzteil' },
    frames: [{ id: 'led', label: { en: 'LED', de: 'LED' }, members: ['LED'] }],
    current: { from: 0.005, to: 0.025, step: 0.001 }, // A
    unknown: ['Rv'],
    measured: 'Rv',
    breaks: { en: 'The LED breaks', de: 'Die LED geht kaputt' },
  },
  {
    id: 'heater',
    setting: {
      en: 'A car seat heater has two heating elements in series; on its low stage both are on.',
      de: 'Eine Sitzheizung im Auto hat zwei Heizelemente in Reihe; auf der kleinen Stufe sind beide in Betrieb.',
    },
    source: { en: 'Car supply', de: 'Bordnetz' },
    frames: [{ id: 'seat', label: { en: 'Seat heater', de: 'Sitzheizung' }, members: ['R1', 'R2'] }],
    current: { from: 0.5, to: 8, step: 0.1 }, // A
    unknown: ['R2'],
    measured: 'R1',
    breaks: { en: 'The heating element $R_1$ breaks', de: 'Das Heizelement $R_1$ brennt durch' },
  },
  {
    id: 'cable',
    setting: {
      en: 'A garden lamp hangs at the end of a long cable; the cable’s two wires together act as a resistance $R_K$.',
      de: 'Eine Gartenlampe hängt am Ende eines langen Kabels; die beiden Adern des Kabels wirken zusammen wie ein Widerstand $R_K$.',
    },
    source: { en: 'Power supply', de: 'Netzteil' },
    frames: [{ id: 'lamp', label: { en: 'Lamp', de: 'Lampe' }, members: ['RL'] }],
    current: { from: 0.3, to: 5, step: 0.1 }, // A
    unknown: ['RK'],
    measured: 'RL',
    breaks: { en: 'One wire of the cable breaks', de: 'Eine Ader des Kabels bricht' },
  },
]);
