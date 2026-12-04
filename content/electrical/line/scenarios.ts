import { scenarios, type Range, type Name } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

export interface Scenario {
  id: string;
  /** What happens, before any value. */
  setting: Both;
  /** The supply, as its frame is labelled. */
  source: Both;
  /** The load, as the text names it; its frame is labelled with the name. */
  load: Name;
  /** The supply's voltages; one is picked. */
  voltages: number[];
  /** The load's rated power, at the supply voltage. */
  power: Range;
  /** What the cable's cores are made of. */
  metal: 'copper' | 'aluminium';
  /** The cable's length, and the cross-sections it may have; one is picked. */
  length: Range;
  crossSections: number[];
  /** The temperature of the cable, °C. */
  temperature: number;
}

export default scenarios<Scenario>([
  {
    id: 'reel',
    setting: { en: 'A fan heater runs in the garden shed on a long extension reel.', de: 'Ein Heizlüfter läuft im Gartenhaus an einer langen Kabeltrommel.' },
    source: { en: 'Socket', de: 'Steckdose' },
    load: { en: 'the fan heater', de: { nominative: 'der Heizlüfter', accusative: 'den Heizlüfter', at: 'am Heizlüfter' } },
    voltages: [230], // V
    power: { from: 1500, to: 2300, step: 100 }, // W
    metal: 'copper',
    length: { from: 25, to: 50, step: 5 }, // m
    crossSections: [1.5], // mm²
    temperature: 20, // °C
  },
  {
    id: 'pump',
    setting: { en: 'A garden pump stands by a pond far from the house, on a cable laid through the lawn.', de: 'Eine Gartenpumpe steht an einem Teich weit vom Haus, an einem Kabel durch den Rasen.' },
    source: { en: 'Socket', de: 'Steckdose' },
    load: { en: 'the pump', de: { nominative: 'die Pumpe', accusative: 'die Pumpe', at: 'an der Pumpe' } },
    voltages: [230], // V
    power: { from: 600, to: 1200, step: 100 }, // W
    metal: 'copper',
    length: { from: 40, to: 80, step: 10 }, // m
    crossSections: [1, 1.5], // mm²
    temperature: 20, // °C
  },
  {
    id: 'car',
    setting: { en: 'A tyre compressor runs from the car battery on a cable to the boot.', de: 'Ein Reifenkompressor läuft an der Autobatterie, mit einem Kabel bis in den Kofferraum.' },
    source: { en: 'Car battery', de: 'Autobatterie' },
    load: { en: 'the compressor', de: { nominative: 'der Kompressor', accusative: 'den Kompressor', at: 'am Kompressor' } },
    voltages: [12], // V
    power: { from: 120, to: 180, step: 10 }, // W
    metal: 'copper',
    length: { from: 3, to: 6, step: 0.5 }, // m
    crossSections: [1.5, 2.5], // mm²
    temperature: 20, // °C
  },
  {
    id: 'shed',
    setting: { en: 'A workshop at the end of a long garden gets its supply through an aluminium cable.', de: 'Eine Werkstatt am Ende eines langen Gartens wird über ein Aluminiumkabel versorgt.' },
    source: { en: 'House supply', de: 'Hausanschluss' },
    load: { en: 'the workshop', de: { nominative: 'die Werkstatt', accusative: 'die Werkstatt', at: 'an der Werkstatt' } },
    voltages: [230], // V
    power: { from: 2000, to: 3600, step: 200 }, // W
    metal: 'aluminium',
    length: { from: 100, to: 200, step: 20 }, // m
    crossSections: [16, 25], // mm²
    temperature: 20, // °C
  },
  {
    id: 'roof',
    setting: {
      en: 'A battery charger runs from a solar system on a cable across a roof, which the sun heats to 60 °C.',
      de: 'Ein Ladegerät läuft an einer Solaranlage, über ein Kabel auf dem Dach, das die Sonne auf 60 °C aufheizt.',
    },
    source: { en: 'Solar system', de: 'Solaranlage' },
    load: { en: 'the charger', de: { nominative: 'das Ladegerät', accusative: 'das Ladegerät', at: 'am Ladegerät' } },
    voltages: [24], // V
    power: { from: 240, to: 480, step: 40 }, // W
    metal: 'copper',
    length: { from: 10, to: 20, step: 2 }, // m
    crossSections: [4, 6], // mm²
    temperature: 60, // °C
  },
  {
    id: 'motorhome',
    setting: { en: 'In a motorhome the fridge stands at the back, on a cable from the leisure battery at the front.', de: 'In einem Wohnmobil steht der Kühlschrank hinten, an einem Kabel von der Bordbatterie vorne.' },
    source: { en: 'Leisure battery', de: 'Bordbatterie' },
    load: { en: 'the fridge', de: { nominative: 'der Kühlschrank', accusative: 'den Kühlschrank', at: 'am Kühlschrank' } },
    voltages: [12], // V
    power: { from: 40, to: 70, step: 5 }, // W
    metal: 'copper',
    length: { from: 3, to: 6, step: 0.5 }, // m
    crossSections: [1.5, 2.5], // mm²
    temperature: 20, // °C
  },
]);
