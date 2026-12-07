import { scenarios, type Range } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

export interface Scenario {
  id: string;
  setting: Both;
  source: Both;
  device: Both;
  /** Voltages of the source. */
  voltages: number[];
  /** The current measured. */
  current: Range;
}

export default scenarios<Scenario>([
  {
    id: 'torch',
    setting: { en: 'A torch: a battery, a switch, a lamp, and the wires between them.', de: 'Eine Taschenlampe: eine Batterie, ein Schalter, eine Lampe und die Drähte dazwischen.' },
    source: { en: 'Battery', de: 'Batterie' },
    device: { en: 'Lamp', de: 'Lampe' },
    voltages: [3, 4.5], // V
    current: { from: 0.2, to: 0.5, step: 0.05 }, // A
  },
  {
    id: 'bicycle',
    setting: { en: 'The rear light of a bicycle hangs on its battery pack by two thin wires.', de: 'Das Rücklicht eines Fahrrads hängt mit zwei dünnen Drähten an seinem Akku.' },
    source: { en: 'Battery pack', de: 'Akku' },
    device: { en: 'Rear light', de: 'Rücklicht' },
    voltages: [6], // V
    current: { from: 0.1, to: 0.4, step: 0.05 }, // A
  },
  {
    id: 'doorbell',
    setting: { en: 'A bell transformer feeds the doorbell through a long bell wire and the push button at the door.', de: 'Ein Klingeltrafo speist die Türklingel über einen langen Klingeldraht und den Taster an der Tür.' },
    source: { en: 'Bell transformer', de: 'Klingeltrafo' },
    device: { en: 'Doorbell', de: 'Türklingel' },
    voltages: [8, 12], // V
    current: { from: 0.5, to: 1, step: 0.1 }, // A
  },
  {
    id: 'railway',
    setting: { en: 'On a model railway a signal lamp hangs on the transformer by its two wires.', de: 'Auf einer Modelleisenbahn hängt eine Signallampe mit ihren zwei Drähten am Trafo.' },
    source: { en: 'Transformer', de: 'Trafo' },
    device: { en: 'Signal lamp', de: 'Signallampe' },
    voltages: [12, 16], // V
    current: { from: 0.05, to: 0.1, step: 0.01 }, // A
  },
]);
