import { scenarios, type Range, type Name } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

export interface Scenario {
  /** Its id; the generator draws how long the device runs (USES) by it. */
  id: string;
  /** What happens, before any value. */
  setting: Both;
  /** The frames' labels: the source and the device. */
  source: Both;
  device: Both;
  /** The load the figure's resistor stands for, as the text names it. */
  name: Name;
  /** The voltages it may run at; one is picked. */
  voltages: number[];
  /** What it takes: a power, or (for a measured current) a current. */
  power: Range;
  current: Range;
  /** The price of a kilowatt-hour. */
  price: Range;
  /** The energy is sold (fed into the grid), not bought. */
  sells?: boolean;
  /** A21: what is chosen for it, if anything: the breaker of its circuit, or a home battery. */
  component?: 'breaker' | 'storage';
  /** It runs from a battery that stores this much: how long it lasts is asked. */
  battery?: Range;
  /**
   * Its load is a heating element, whose resistance stays when the voltage changes, named here:
   * its resistance, and what a lower voltage or another resistance does to the power, are asked.
   */
  heating?: Both;
}

export default scenarios<Scenario>([
  {
    id: 'kettle',
    setting: { en: 'A kettle boils water for tea several times a day.', de: 'Ein Wasserkocher kocht mehrmals am Tag Wasser für Tee.' },
    source: { en: 'Socket', de: 'Steckdose' },
    device: { en: 'Kettle', de: 'Wasserkocher' },
    name: { en: 'the kettle', de: { nominative: 'der Wasserkocher', accusative: 'den Wasserkocher', at: 'am Wasserkocher' } },
    voltages: [230], // V
    power: { from: 1800, to: 3000, step: 200 }, // W
    current: { from: 8, to: 13, step: 0.5 }, // A
    price: { from: 0.28, to: 0.4, step: 0.01 }, // € per kWh
    component: 'breaker',
    heating: { en: 'the heating element of the kettle', de: 'das Heizelement des Wasserkochers' },
  },
  {
    id: 'heater',
    setting: { en: 'A fan heater warms a cold workshop in winter.', de: 'Ein Heizlüfter wärmt im Winter eine kalte Werkstatt.' },
    source: { en: 'Socket', de: 'Steckdose' },
    device: { en: 'Fan heater', de: 'Heizlüfter' },
    name: { en: 'the fan heater', de: { nominative: 'der Heizlüfter', accusative: 'den Heizlüfter', at: 'am Heizlüfter' } },
    voltages: [230], // V
    power: { from: 1000, to: 2000, step: 500 }, // W
    current: { from: 4, to: 9, step: 0.5 }, // A
    price: { from: 0.28, to: 0.4, step: 0.01 }, // € per kWh
    component: 'breaker',
    heating: { en: 'the heating element of the fan heater', de: 'das Heizelement des Heizlüfters' },
  },
  {
    id: 'car',
    setting: { en: 'An e-car charges overnight from a wallbox on one phase of the mains.', de: 'Ein E-Auto lädt über Nacht an einer Wallbox, an einer Phase des Netzes.' },
    source: { en: 'Wallbox', de: 'Wallbox' },
    device: { en: 'E-car', de: 'E-Auto' },
    name: { en: 'the car', de: { nominative: 'das Auto', accusative: 'das Auto', at: 'am Auto' } },
    voltages: [230], // V
    power: { from: 2300, to: 3680, step: 230 }, // W
    current: { from: 10, to: 16, step: 1 }, // A
    price: { from: 0.28, to: 0.4, step: 0.01 }, // € per kWh
    component: 'breaker',
  },
  {
    id: 'standby',
    setting: {
      en: 'The television, the sound bar and the games console of a living room wait in standby when they are off.',
      de: 'Fernseher, Soundbar und Spielkonsole eines Wohnzimmers warten im Standby, wenn sie aus sind.',
    },
    source: { en: 'Socket strip', de: 'Steckdosenleiste' },
    device: { en: 'Standby', de: 'Standby' },
    name: { en: 'the standby', de: { nominative: 'der Standby', accusative: 'den Standby', at: 'am Standby' } },
    voltages: [230], // V
    power: { from: 2, to: 15, step: 0.5 }, // W
    current: { from: 0.01, to: 0.06, step: 0.005 }, // A
    price: { from: 0.28, to: 0.4, step: 0.01 }, // € per kWh
  },
  {
    id: 'solar',
    setting: {
      en: 'A solar panel on a balcony feeds the grid through an inverter, which loads it like a resistance.',
      de: 'Ein Solarmodul auf dem Balkon speist über einen Wechselrichter ins Netz; der belastet es wie ein Widerstand.',
    },
    source: { en: 'Solar panel', de: 'Solarmodul' },
    device: { en: 'Inverter', de: 'Wechselrichter' },
    name: { en: 'the inverter', de: { nominative: 'der Wechselrichter', accusative: 'den Wechselrichter', at: 'am Wechselrichter' } },
    voltages: [30, 32, 34, 36, 38, 40], // V
    power: { from: 300, to: 440, step: 20 }, // W
    current: { from: 8, to: 12, step: 0.5 }, // A
    price: { from: 0.06, to: 0.09, step: 0.005 }, // € per kWh
    sells: true,
    component: 'storage',
  },
  {
    id: 'motorhome',
    setting: {
      en: 'A motorhome stands overnight without shore power: the fridge, the lights and the heating fan run from the leisure battery.',
      de: 'Ein Wohnmobil steht über Nacht ohne Landstrom: Kühlschrank, Licht und Heizungsgebläse werden von der Bordbatterie versorgt.',
    },
    source: { en: 'Leisure battery', de: 'Bordbatterie' },
    device: { en: 'On-board loads', de: 'Bordnetz' },
    name: { en: 'the on-board supply', de: { nominative: 'das Bordnetz', accusative: 'das Bordnetz', at: 'am Bordnetz' } },
    voltages: [12], // V
    power: { from: 60, to: 120, step: 5 }, // W
    current: { from: 5, to: 10, step: 0.5 }, // A
    price: { from: 0.5, to: 0.8, step: 0.05 }, // € per kWh
    battery: { from: 1000, to: 1500, step: 100 }, // Wh
  },
]);
