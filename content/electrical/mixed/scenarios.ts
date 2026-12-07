import { scenarios, type Range } from '@sdk/scenarios';
import { E12, seriesValues } from '@sdk/values';
import type { Both } from '@sdk/text';

/** The shape of a scenario's network. */
export type Shape = 'mixed' | 'ladder';

export interface Scenario {
  id: string;
  /** What happens, before any value. */
  setting: Both;
  shape: Shape;
  /** How many resistors, at least and at most; a ladder counts its rungs. */
  count: [number, number];
  /** The resistance values to draw from. */
  resistances: number[];
  /** The supply's voltage; or, where the task gives a current instead, the current a lab supply holds. */
  voltage: Range;
  current: Range;
}

export default scenarios<Scenario>([
  {
    id: 'speakers',
    setting: {
      en: 'Several loudspeakers are wired to one amplifier output, some in series, some in parallel. The amplifier must not see too small a load resistance.',
      de: 'Mehrere Lautsprecher hängen an einem Verstärkerausgang, manche in Reihe, manche parallel. Der Verstärker darf keinen zu kleinen Lastwiderstand sehen.',
    },
    shape: 'mixed',
    count: [3, 4],
    resistances: [4, 8, 16], // Ω
    voltage: { from: 8, to: 16, step: 1 }, // V
    current: { from: 0.5, to: 2.5, step: 0.1 }, // A
  },
  {
    id: 'seat-heating',
    setting: {
      en: 'The heating of a car seat is made of heating wires joined in series and in parallel.',
      de: 'Die Sitzheizung eines Autos besteht aus Heizdrähten, die in Reihe und parallel geschaltet sind.',
    },
    shape: 'mixed',
    count: [3, 5],
    resistances: seriesValues(1, 10, E12), // Ω
    voltage: { from: 12, to: 14, step: 1 }, // V
    current: { from: 1, to: 6, step: 0.5 }, // A
  },
  {
    id: 'ladder',
    setting: {
      en: 'A digital-to-analog converter divides its reference with an R-2R ladder: resistors $R$ along the line, $2R$ to ground.',
      de: 'Ein Digital-Analog-Umsetzer teilt seine Referenz mit einem R-2R-Netzwerk: Widerstände $R$ entlang der Leitung, $2R$ nach Masse.',
    },
    shape: 'ladder',
    count: [1, 2],
    resistances: seriesValues(1000, 10000, E12), // Ω
    voltage: { from: 2, to: 5, step: 0.5 }, // V
    current: { from: 0.0001, to: 0.001, step: 0.0001 }, // A
  },
  {
    id: 'test-load',
    setting: {
      en: 'To test a power supply, load resistors are joined in series and in parallel into one test load.',
      de: 'Um ein Netzteil zu prüfen, werden Lastwiderstände in Reihe und parallel zu einer Prüflast verschaltet.',
    },
    shape: 'mixed',
    count: [3, 5],
    resistances: seriesValues(10, 100, E12), // Ω
    voltage: { from: 5, to: 24, step: 1 }, // V
    current: { from: 0.1, to: 1, step: 0.05 }, // A
  },
]);
