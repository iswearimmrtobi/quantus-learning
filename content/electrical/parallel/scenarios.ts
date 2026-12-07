import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/** A device of a scenario: what the text calls it, and its power from the rating plate. */
export interface Device {
  name: Both;
  power: number;
}

export interface Scenario {
  id: string;
  /** What happens, before any value. */
  setting: Both;
  /** The frames' labels: the supply, and the frame around all the devices. */
  source: Both;
  loads: Both;
  /** The supply's voltage. */
  voltage: number;
  /** The fuse's rating. */
  fuse: number;
  /** The devices it may have; two to four are drawn. */
  devices: Device[];
}

export default scenarios<Scenario>([
  {
    id: 'kitchen',
    setting: { en: 'In a kitchen several devices run on the same circuit of sockets.', de: 'In einer Küche laufen mehrere Geräte am selben Steckdosenkreis.' },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Sockets', de: 'Steckdosen' },
    voltage: 230, // V
    fuse: 16, // A
    devices: [
      { name: { en: 'kettle', de: 'Wasserkocher' }, power: 2000 }, // W
      { name: { en: 'toaster', de: 'Toaster' }, power: 800 }, // W
      { name: { en: 'coffee machine', de: 'Kaffeemaschine' }, power: 1400 }, // W
      { name: { en: 'radio', de: 'Radio' }, power: 20 }, // W
      { name: { en: 'fridge', de: 'Kühlschrank' }, power: 150 }, // W
      { name: { en: 'mixer', de: 'Mixer' }, power: 500 }, // W
    ],
  },
  {
    id: 'car',
    setting: { en: 'In a car the lights hang side by side on the on-board supply.', de: 'Im Auto hängen die Lampen nebeneinander am Bordnetz.' },
    source: { en: 'Car supply', de: 'Bordnetz' },
    loads: { en: 'Lights', de: 'Beleuchtung' },
    voltage: 12, // V
    fuse: 15, // A
    devices: [
      { name: { en: 'left headlight', de: 'Scheinwerfer links' }, power: 55 }, // W
      { name: { en: 'right headlight', de: 'Scheinwerfer rechts' }, power: 55 }, // W
      { name: { en: 'left tail light', de: 'Rücklicht links' }, power: 5 }, // W
      { name: { en: 'right tail light', de: 'Rücklicht rechts' }, power: 5 }, // W
      { name: { en: 'fog light', de: 'Nebelscheinwerfer' }, power: 55 }, // W
      { name: { en: 'number plate light', de: 'Kennzeichenleuchte' }, power: 5 }, // W
    ],
  },
  {
    id: 'house',
    setting: { en: 'The lamps of a flat hang on one lighting circuit.', de: 'Die Lampen einer Wohnung hängen an einem Lichtstromkreis.' },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Lamps', de: 'Lampen' },
    voltage: 230, // V
    fuse: 10, // A
    devices: [
      { name: { en: 'ceiling lamp', de: 'Deckenlampe' }, power: 100 }, // W
      { name: { en: 'reading lamp', de: 'Leselampe' }, power: 40 }, // W
      { name: { en: 'hall lamp', de: 'Flurlampe' }, power: 60 }, // W
      { name: { en: 'bathroom lamp', de: 'Badlampe' }, power: 75 }, // W
      { name: { en: 'LED strip', de: 'LED-Streifen' }, power: 20 }, // W
    ],
  },
  {
    id: 'workbench',
    setting: { en: 'At a workbench several tools are plugged into one socket strip.', de: 'An einer Werkbank stecken mehrere Werkzeuge in einer Steckdosenleiste.' },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Socket strip', de: 'Steckdosenleiste' },
    voltage: 230, // V
    fuse: 16, // A
    devices: [
      { name: { en: 'drill', de: 'Bohrmaschine' }, power: 700 }, // W
      { name: { en: 'angle grinder', de: 'Winkelschleifer' }, power: 1200 }, // W
      { name: { en: 'work lamp', de: 'Arbeitsleuchte' }, power: 60 }, // W
      { name: { en: 'vacuum cleaner', de: 'Staubsauger' }, power: 1000 }, // W
      { name: { en: 'soldering iron', de: 'Lötkolben' }, power: 60 }, // W
    ],
  },
  {
    id: 'motorhome',
    setting: { en: 'In a motorhome the devices on board hang side by side on the leisure battery.', de: 'In einem Wohnmobil hängen die Geräte an Bord nebeneinander an der Bordbatterie.' },
    source: { en: 'Leisure battery', de: 'Bordbatterie' },
    loads: { en: 'On board', de: 'Bordnetz' },
    voltage: 12, // V
    fuse: 15, // A
    devices: [
      { name: { en: 'fridge', de: 'Kühlschrank' }, power: 60 }, // W
      { name: { en: 'water pump', de: 'Wasserpumpe' }, power: 50 }, // W
      { name: { en: 'interior lights', de: 'Innenbeleuchtung' }, power: 25 }, // W
      { name: { en: 'heating fan', de: 'Heizungsgebläse' }, power: 35 }, // W
      { name: { en: 'television', de: 'Fernseher' }, power: 45 }, // W
      { name: { en: 'phone charger', de: 'Handy-Ladegerät' }, power: 15 }, // W
    ],
  },
]);
