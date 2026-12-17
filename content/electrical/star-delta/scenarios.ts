import { scenarios, type Range } from '@sdk/scenarios';
import { E12, seriesValues } from '@sdk/values';
import type { Both } from '@sdk/text';

/**
 * B23 Star–delta: networks of five resistors as a bridge, four in its arms and a fifth across its
 * middle, that series and parallel alone cannot reduce. Each entry is one situation such a bridge
 * stands for.
 */
export interface Scenario {
  id: string;
  /** What happens, before any value. */
  setting: Both;
  /** The resistances of the four arms, R1 to R4, to draw from (ohms). */
  arms: number[];
  /** The resistance of the fifth resistor across the middle, R5, to draw from (ohms). */
  middle: number[];
  /** The supply's voltage; or, where the task gives a current instead, the current a lab supply holds. */
  voltage: Range;
  current: Range;
}

export default scenarios<Scenario>([
  {
    id: 'meter-bridge',
    setting: {
      en: 'A bridge of four resistors is read by a moving-coil meter between its two midpoints. The meter is not ideal: it has an internal resistance $R_5$, so a current flows through it.',
      de: 'Eine Brücke aus vier Widerständen wird mit einem Drehspulmessgerät zwischen ihren beiden Mittelpunkten abgelesen. Das Messgerät ist nicht ideal: Es hat einen Innenwiderstand $R_5$, also fließt Strom hindurch.',
    },
    arms: seriesValues(100, 1000, E12), // Ω
    middle: [100, 150, 220, 330, 470], // Ω
    voltage: { from: 3, to: 12, step: 1 }, // V
    current: { from: 0.005, to: 0.03, step: 0.001 }, // A
  },
  {
    id: 'seat-heating',
    setting: {
      en: 'In the heating mat of a car seat, four heating wires form two paths from plus to minus. A fifth wire $R_5$ joins the two paths in their middle, so the mat still heats if one wire breaks.',
      de: 'In der Heizmatte eines Autositzes bilden vier Heizdrähte zwei Wege von Plus nach Minus. Ein fünfter Draht $R_5$ verbindet die beiden Wege in ihrer Mitte, damit die Matte noch heizt, wenn ein Draht reißt.',
    },
    arms: seriesValues(1, 10, E12), // Ω
    middle: [1, 1.5, 2.2, 3.3], // Ω
    voltage: { from: 12, to: 14, step: 1 }, // V
    current: { from: 2, to: 6, step: 0.5 }, // A
  },
  {
    id: 'test-load',
    setting: {
      en: 'To test a power supply, five load resistors are screwed onto a board as a bridge: four in the arms, the fifth, $R_5$, across the middle.',
      de: 'Um ein Netzteil zu prüfen, werden fünf Lastwiderstände als Brücke auf eine Platte geschraubt: vier in den Zweigen, der fünfte, $R_5$, quer in der Mitte.',
    },
    arms: seriesValues(10, 100, E12), // Ω
    middle: [10, 15, 22, 33, 47], // Ω
    voltage: { from: 5, to: 24, step: 1 }, // V
    current: { from: 0.1, to: 0.5, step: 0.05 }, // A
  },
  {
    id: 'lab-kit',
    setting: {
      en: 'In the lab, five resistors from the kit are plugged into a bridge, the fifth, $R_5$, across the middle, to compare the star–delta conversion with a measurement.',
      de: 'Im Labor werden fünf Widerstände aus dem Sortiment zu einer Brücke gesteckt, der fünfte, $R_5$, quer in der Mitte, um die Stern-Dreieck-Umwandlung mit einer Messung zu vergleichen.',
    },
    arms: seriesValues(1000, 10000, E12), // Ω
    middle: [1000, 2200, 3300, 4700], // Ω
    voltage: { from: 5, to: 15, step: 1 }, // V
    current: { from: 0.0005, to: 0.003, step: 0.0001 }, // A
  },
]);
