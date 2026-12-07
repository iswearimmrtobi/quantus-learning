import { scenarios, type Range, type Name } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

export interface Scenario {
  id: string;
  /** The battery and the load, as the text names them; their frames are labelled with the names. */
  source: Name;
  load: Name;
  /** What happens, before any value. */
  setting: Both;
  /** Open-circuit voltages it may have: what a full battery of the kind shows. */
  voltages: number[];
  /** Its inner resistance, and the current the load draws. */
  innerResistance: Range;
  current: Range;
  /** How a second battery of the kind is added: two in series for more voltage, in parallel for more current. */
  pair: 'series' | 'parallel';
}

export default scenarios<Scenario>([
  {
    id: 'motorhome',
    source: { en: 'the leisure battery', de: { nominative: 'die Bordbatterie', accusative: 'die Bordbatterie', at: 'an der Bordbatterie' } },
    load: { en: 'the roof fan', de: { nominative: 'der Dachlüfter', accusative: 'den Dachlüfter', at: 'am Dachlüfter' } },
    setting: { en: 'In a motorhome the roof fan runs off the leisure battery.', de: 'In einem Wohnmobil wird der Dachlüfter von der Bordbatterie versorgt.' },
    voltages: [12.6, 12.7, 12.8], // V
    innerResistance: { from: 0.01, to: 0.05, step: 0.005 }, // Ω
    current: { from: 2, to: 5, step: 0.5 }, // A
    pair: 'parallel',
  },
  {
    id: 'drill',
    source: { en: 'the battery pack', de: { nominative: 'der Akku', accusative: 'den Akku', at: 'am Akku' } },
    load: { en: 'the motor', de: { nominative: 'der Motor', accusative: 'den Motor', at: 'am Motor' } },
    setting: { en: 'A cordless drill drives a long screw into hard wood.', de: 'Ein Akkuschrauber dreht eine lange Schraube in Hartholz.' },
    voltages: [18, 19, 20], // V
    innerResistance: { from: 0.05, to: 0.15, step: 0.01 }, // Ω
    current: { from: 8, to: 20, step: 1 }, // A
    pair: 'series',
  },
  {
    id: 'car',
    source: { en: 'the car battery', de: { nominative: 'die Autobatterie', accusative: 'die Autobatterie', at: 'an der Autobatterie' } },
    load: { en: 'the starter motor', de: { nominative: 'der Anlasser', accusative: 'den Anlasser', at: 'am Anlasser' } },
    setting: { en: 'On a cold morning a car is started.', de: 'An einem kalten Morgen wird ein Auto gestartet.' },
    voltages: [12.4, 12.6, 12.8], // V
    innerResistance: { from: 0.005, to: 0.015, step: 0.001 }, // Ω
    current: { from: 100, to: 250, step: 10 }, // A
    pair: 'parallel',
  },
  {
    id: 'block',
    source: { en: 'the 9 V battery', de: { nominative: 'der 9-V-Block', accusative: 'den 9-V-Block', at: 'am 9-V-Block' } },
    load: { en: 'the radio', de: { nominative: 'das Radio', accusative: 'das Radio', at: 'am Radio' } },
    setting: { en: 'A small radio runs off a 9 V battery.', de: 'Ein kleines Radio läuft mit einem 9-V-Block.' },
    voltages: [9, 9.2, 9.4, 9.5], // V
    innerResistance: { from: 1, to: 3, step: 0.5 }, // Ω
    current: { from: 0.02, to: 0.1, step: 0.01 }, // A
    pair: 'series',
  },
  {
    id: 'ebike',
    source: { en: 'the battery', de: { nominative: 'der Akku', accusative: 'den Akku', at: 'am Akku' } },
    load: { en: 'the motor', de: { nominative: 'der Motor', accusative: 'den Motor', at: 'am Motor' } },
    setting: { en: 'An e-bike climbs a steep hill.', de: 'Ein E-Bike fährt einen steilen Berg hinauf.' },
    voltages: [36, 38, 40, 42], // V
    innerResistance: { from: 0.1, to: 0.3, step: 0.02 }, // Ω
    current: { from: 5, to: 15, step: 1 }, // A
    pair: 'parallel',
  },
]);
