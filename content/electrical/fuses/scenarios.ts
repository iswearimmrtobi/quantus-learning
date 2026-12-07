import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/** A device of a scenario: what the text calls it, and its power. */
export interface Device {
  name: Both;
  power: number;
}

export interface Scenario {
  /** The generator words the task by it: one of these four. */
  id: 'kitchen' | 'short' | 'workshop' | 'rcd';
  /** What happens, before any value. */
  setting: Both;
  /** The frames' labels: the supply and the devices. */
  source: Both;
  loads: Both;
  /** The devices it may have; as many as `count` are drawn. */
  devices: Device[];
  /** How many of its devices run: at least, at most. */
  count: [number, number];
}

export default scenarios<Scenario>([
  {
    id: 'kitchen',
    setting: { en: 'In a kitchen several devices run on one circuit, wired in $1.5\\,\\mathrm{mm^2}$ copper and protected by a $16\\,\\mathrm{A}$ breaker.', de: 'In einer Küche laufen mehrere Geräte an einem Stromkreis, verlegt in $1{,}5\\,\\mathrm{mm^2}$ Kupfer und abgesichert mit $16\\,\\mathrm{A}$.' },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Kitchen', de: 'Küche' },
    devices: [
      { name: { en: 'toaster', de: 'Toaster' }, power: 800 }, // W
      { name: { en: 'coffee machine', de: 'Kaffeemaschine' }, power: 1200 }, // W
      { name: { en: 'fridge', de: 'Kühlschrank' }, power: 150 }, // W
      { name: { en: 'microwave', de: 'Mikrowelle' }, power: 900 }, // W
      { name: { en: 'radio', de: 'Radio' }, power: 20 }, // W
    ],
    count: [2, 3],
  },
  {
    id: 'short',
    setting: {
      en: 'A floor lamp hangs on a long cord; the wiring from the meter to the lamp and back has a loop resistance $R_S$. The cord gets crushed under a cupboard, and its two cores touch.',
      de: 'Eine Stehlampe hängt an einer langen Leitung; die Leitungen vom Zähler zur Lampe und zurück haben den Schleifenwiderstand $R_S$. Die Leitung wird unter einem Schrank gequetscht, und ihre beiden Adern berühren sich.',
    },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Lamp', de: 'Lampe' },
    devices: [
      { name: { en: 'lamp', de: 'Lampe' }, power: 60 }, // W
      { name: { en: 'lamp', de: 'Lampe' }, power: 100 }, // W
      { name: { en: 'lamp', de: 'Lampe' }, power: 40 }, // W
    ],
    count: [1, 1],
  },
  {
    id: 'workshop',
    setting: { en: 'A workshop gets a new circuit in $2.5\\,\\mathrm{mm^2}$ copper for its tools.', de: 'Eine Werkstatt bekommt einen neuen Stromkreis in $2{,}5\\,\\mathrm{mm^2}$ Kupfer für ihre Werkzeuge.' },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Workshop', de: 'Werkstatt' },
    devices: [
      { name: { en: 'saw', de: 'Säge' }, power: 1800 }, // W
      { name: { en: 'drill', de: 'Bohrmaschine' }, power: 700 }, // W
      { name: { en: 'vacuum cleaner', de: 'Staubsauger' }, power: 1000 }, // W
      { name: { en: 'work lamp', de: 'Arbeitsleuchte' }, power: 60 }, // W
      { name: { en: 'grinder', de: 'Schleifer' }, power: 900 }, // W
    ],
    count: [2, 3],
  },
  {
    id: 'rcd',
    setting: {
      en: 'The metal housing of an old washing machine has come in touch with the live core inside. Anyone touching it would close a second path through their body to earth.',
      de: 'Das Metallgehäuse einer alten Waschmaschine hat innen Kontakt mit dem spannungsführenden Leiter bekommen. Wer es berührt, schlösse einen zweiten Weg durch seinen Körper zur Erde.',
    },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Washing machine', de: 'Waschmaschine' },
    devices: [
      { name: { en: 'washing machine', de: 'Waschmaschine' }, power: 2000 }, // W
      { name: { en: 'washing machine', de: 'Waschmaschine' }, power: 2200 }, // W
      { name: { en: 'washing machine', de: 'Waschmaschine' }, power: 1800 }, // W
    ],
    count: [1, 1],
  },
]);
