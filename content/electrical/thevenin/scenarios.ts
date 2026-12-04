import { scenarios } from '@sdk/scenarios';
import type { SourceQuantity } from '@sdk/checks';
import type { Both } from '@sdk/text';

export interface Scenario {
  /** Its id; the generator draws the values (DRAWS) by it. */
  id: string;
  /** What happens, before any value. */
  setting: Both;
  /** The frame around the network, and the load's. */
  network: Both;
  load: Both;
  /** The source on the left: a voltage source U, or a current source Iq. */
  source: 'voltage' | 'current';
  /** The parts above A, from the top down, and what lies between A and B besides the load. */
  upper: string[];
  /** A second source in the branch between A and B (superposition). */
  second?: boolean;
  /** U_0, R_i and I_k in the parts' symbols, LaTeX. */
  formulas: Record<SourceQuantity, string>;
  /** The symbol of each part, by id. */
  symbols: Record<string, string>;
}

export default scenarios<Scenario>([
  {
    id: 'sensor',
    setting: {
      en: 'A temperature sensor $R_2$ sits under a fixed resistor $R_1$; the input of a measuring device $R_L$ reads the voltage across the sensor.',
      de: 'Ein Temperatursensor $R_2$ sitzt unter einem festen Widerstand $R_1$; der Eingang eines Messgeräts $R_L$ misst die Spannung am Sensor.',
    },
    network: { en: 'Sensor circuit', de: 'Sensorschaltung' },
    load: { en: 'Input', de: 'Eingang' },
    source: 'voltage',
    upper: ['R1'],
    formulas: { voltage: 'U \\cdot \\frac{R_{2}}{R_{1} + R_{2}}', resistance: '\\frac{R_{1} R_{2}}{R_{1} + R_{2}}', current: '\\frac{U}{R_{1}}' },
    symbols: { U: 'U', R1: 'R_{1}', R2: 'R_{2}', RL: 'R_{L}' },
  },
  {
    id: 'pad',
    setting: {
      en: 'An amplifier with the output resistance $R_a$ drives a loudspeaker $R_L$ through an attenuator of $R_1$ in series and $R_2$ across the speaker.',
      de: 'Ein Verstärker mit dem Ausgangswiderstand $R_a$ treibt einen Lautsprecher $R_L$ über einen Abschwächer aus $R_1$ in Reihe und $R_2$ parallel zum Lautsprecher.',
    },
    network: { en: 'Amplifier and attenuator', de: 'Verstärker und Abschwächer' },
    load: { en: 'Speaker', de: 'Lautsprecher' },
    source: 'voltage',
    upper: ['Ra', 'R1'],
    formulas: { voltage: 'U \\cdot \\frac{R_{2}}{R_{a} + R_{1} + R_{2}}', resistance: '\\frac{(R_{a} + R_{1}) R_{2}}{R_{a} + R_{1} + R_{2}}', current: '\\frac{U}{R_{a} + R_{1}}' },
    symbols: { U: 'U', Ra: 'R_{a}', R1: 'R_{1}', R2: 'R_{2}', RL: 'R_{L}' },
  },
  {
    id: 'chargers',
    setting: {
      en: 'In a motorhome the alternator, with $U_1$ through its cable $R_1$, and a charger, with $U_2$ through its cable $R_2$, feed a heated blanket $R_L$ together.',
      de: 'Im Wohnmobil speisen die Lichtmaschine mit $U_1$ über ihr Kabel $R_1$ und ein Ladegerät mit $U_2$ über sein Kabel $R_2$ gemeinsam eine Heizdecke $R_L$.',
    },
    network: { en: 'Alternator and charger', de: 'Lichtmaschine und Ladegerät' },
    load: { en: 'Heated blanket', de: 'Heizdecke' },
    source: 'voltage',
    upper: ['R1'],
    second: true,
    formulas: {
      voltage: '\\frac{U_{1} R_{2} + U_{2} R_{1}}{R_{1} + R_{2}}',
      resistance: '\\frac{R_{1} R_{2}}{R_{1} + R_{2}}',
      current: '\\frac{U_{1}}{R_{1}} + \\frac{U_{2}}{R_{2}}',
    },
    symbols: { U1: 'U_{1}', U2: 'U_{2}', R1: 'R_{1}', R2: 'R_{2}', RL: 'R_{L}' },
  },
  {
    id: 'transmitter',
    setting: {
      en: 'A pressure transmitter drives a current $I_q$ down a long cable $R_1$; a measuring resistor $R_2$ turns it into a voltage, which a display $R_L$ reads.',
      de: 'Ein Drucktransmitter treibt einen Strom $I_q$ durch ein langes Kabel $R_1$; ein Messwiderstand $R_2$ macht daraus eine Spannung, die eine Anzeige $R_L$ anzeigt.',
    },
    network: { en: 'Transmitter and cable', de: 'Transmitter und Kabel' },
    load: { en: 'Display', de: 'Anzeige' },
    source: 'current',
    upper: ['R1'],
    formulas: { voltage: 'I_{q} R_{2}', resistance: 'R_{2}', current: 'I_{q}' },
    symbols: { Iq: 'I_{q}', R1: 'R_{1}', R2: 'R_{2}', RL: 'R_{L}' },
  },
]);
