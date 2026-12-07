import { scenarios, type Name, type Range } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * B1 Ohm's law: one resistive load on one source. Every load must keep its resistance when the
 * voltage changes: a heating wire, a heating element, a resistor; no motor, no charger, no bulb.
 */
export interface Scenario {
  id: string;
  /** What happens, before any value. */
  setting: Both;
  /** The source, as its frame is labelled. */
  source: Both;
  /** The load, as the text names it; its frame is labelled with the name. */
  device: Name;
  /** The voltages it may run at; one is picked. */
  voltages: number[];
  /** The current it draws. */
  current: Range;
}

export default scenarios<Scenario>([
  {
    id: 'cutter',
    setting: { en: 'A hot-wire cutter melts its way through a block of foam.', de: 'Ein Styroporschneider schmilzt sich mit einem heißen Draht durch einen Block Styropor.' },
    source: { en: 'Power supply', de: 'Netzteil' },
    device: { en: 'the heating wire', de: { nominative: 'der Heizdraht', accusative: 'den Heizdraht', at: 'am Heizdraht' } },
    voltages: [6, 9, 12], // V
    current: { from: 1, to: 4, step: 0.5 }, // A
  },
  {
    id: 'toaster',
    setting: { en: 'A toaster browns two slices of bread with its heating element.', de: 'Ein Toaster bräunt zwei Scheiben Brot mit seinem Heizelement.' },
    source: { en: 'Socket', de: 'Steckdose' },
    device: { en: 'the heating element', de: { nominative: 'das Heizelement', accusative: 'das Heizelement', at: 'am Heizelement' } },
    voltages: [230], // V
    current: { from: 2.5, to: 5.5, step: 0.1 }, // A
  },
  {
    id: 'rear-window',
    setting: { en: 'The thin wires of a car’s rear-window heater clear the misted glass.', de: 'Die feinen Drähte der Heckscheibenheizung eines Autos befreien die beschlagene Scheibe.' },
    source: { en: 'Car battery', de: 'Autobatterie' },
    device: { en: 'the rear-window heater', de: { nominative: 'die Heckscheibenheizung', accusative: 'die Heckscheibenheizung', at: 'an der Heckscheibenheizung' } },
    voltages: [12], // V
    current: { from: 5, to: 12, step: 0.5 }, // A
  },
  {
    id: 'blanket',
    setting: { en: 'A heated blanket keeps a passenger warm on a winter drive.', de: 'Eine Heizdecke hält auf einer Winterfahrt den Beifahrer warm.' },
    source: { en: 'Socket in the car', de: 'Bordsteckdose' },
    device: { en: 'the heated blanket', de: { nominative: 'die Heizdecke', accusative: 'die Heizdecke', at: 'an der Heizdecke' } },
    voltages: [12], // V
    current: { from: 2, to: 5, step: 0.5 }, // A
  },
  {
    id: 'soldering',
    setting: { en: 'A soldering iron heats its tip with a heating element fed by its station.', de: 'Ein Lötkolben heizt seine Spitze mit einem Heizelement, das seine Station speist.' },
    source: { en: 'Soldering station', de: 'Lötstation' },
    device: { en: 'the heating element', de: { nominative: 'das Heizelement', accusative: 'das Heizelement', at: 'am Heizelement' } },
    voltages: [12, 24], // V
    current: { from: 1, to: 3, step: 0.1 }, // A
  },
  {
    id: 'breadboard',
    setting: { en: 'On a breadboard a component of unknown kind hangs on a lab supply; it behaves like a resistor.', de: 'Auf einem Steckbrett hängt ein Bauteil an einem Labornetzteil; es verhält sich wie ein Widerstand.' },
    source: { en: 'Lab supply', de: 'Labornetzteil' },
    device: { en: 'the component', de: { nominative: 'das Bauteil', accusative: 'das Bauteil', at: 'am Bauteil' } },
    voltages: [3, 5, 9, 12], // V
    current: { from: 0.002, to: 0.05, step: 0.001 }, // A
  },
]);
