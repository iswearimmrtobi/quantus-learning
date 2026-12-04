import { scenarios, type Range } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/** One of the two sources: a battery, a solar panel, a power supply. */
export interface Source {
  /** As the text names it, without its article (“the …”, “die …”). */
  name: Both;
  /** It is “das” in German, not “die”: a solar panel, a power supply. */
  neuter?: boolean;
  /** Its source voltage, V. */
  voltage: Range;
  /** Its internal resistance, Ω: an E12 value between these. */
  resistance: Omit<Range, 'step'>;
}

export interface Scenario {
  id: string;
  /** What happens, before any value. */
  setting: Both;
  sources: [Source, Source];
  /** The load, and its resistance, Ω: an E12 value between these. */
  load: { name: Both; resistance: Omit<Range, 'step'> };
}

export default scenarios<Scenario>([
  {
    id: 'jump-start',
    setting: {
      en: 'A car with a flat battery is jump-started: jump leads join its battery to the charged battery of another car. The lights of the flat car are on.',
      de: 'Ein Auto mit leerer Batterie bekommt Starthilfe: Überbrückungskabel verbinden seine Batterie mit der geladenen Batterie eines anderen Autos. Das Licht des liegengebliebenen Autos ist an.',
    },
    sources: [
      { name: { en: 'charged battery', de: 'geladene Batterie' }, voltage: { from: 12.6, to: 12.8, step: 0.1 }, resistance: { from: 0.01, to: 0.02 } },
      { name: { en: 'flat battery', de: 'leere Batterie' }, voltage: { from: 11.6, to: 12.0, step: 0.1 }, resistance: { from: 0.022, to: 0.047 } },
    ],
    load: { name: { en: 'lights', de: 'Licht' }, resistance: { from: 1, to: 2.2 } },
  },
  {
    id: 'solar',
    setting: {
      en: 'On an allotment a solar panel charges a battery while a water pump runs from both.',
      de: 'Im Schrebergarten lädt ein Solarmodul eine Batterie, während eine Wasserpumpe an beiden läuft.',
    },
    sources: [
      { name: { en: 'solar panel', de: 'Solarmodul' }, neuter: true, voltage: { from: 18, to: 21, step: 0.5 }, resistance: { from: 2.2, to: 4.7 } },
      { name: { en: 'battery', de: 'Batterie' }, voltage: { from: 12.2, to: 12.8, step: 0.1 }, resistance: { from: 0.1, to: 0.33 } },
    ],
    load: { name: { en: 'pump', de: 'Pumpe' }, resistance: { from: 3.3, to: 8.2 } },
  },
  {
    id: 'chargers',
    setting: {
      en: 'Two USB power supplies are joined to feed a long LED strip together.',
      de: 'Zwei USB-Netzteile werden zusammengeschaltet, um gemeinsam eine lange LED-Leiste zu versorgen.',
    },
    sources: [
      { name: { en: 'power supply 1', de: 'Netzteil 1' }, neuter: true, voltage: { from: 5.0, to: 5.2, step: 0.05 }, resistance: { from: 0.15, to: 0.47 } },
      { name: { en: 'power supply 2', de: 'Netzteil 2' }, neuter: true, voltage: { from: 4.85, to: 5.05, step: 0.05 }, resistance: { from: 0.22, to: 0.68 } },
    ],
    load: { name: { en: 'LED strip', de: 'LED-Leiste' }, resistance: { from: 2.2, to: 4.7 } },
  },
  {
    id: 'camper',
    setting: {
      en: 'In a camper two batteries of different charge are wired in parallel; the fridge runs from them.',
      de: 'Im Wohnmobil sind zwei unterschiedlich geladene Batterien parallel geschaltet; der Kühlschrank läuft an ihnen.',
    },
    sources: [
      { name: { en: 'battery 1', de: 'Batterie 1' }, voltage: { from: 12.6, to: 12.9, step: 0.1 }, resistance: { from: 0.022, to: 0.047 } },
      { name: { en: 'battery 2', de: 'Batterie 2' }, voltage: { from: 12.0, to: 12.4, step: 0.1 }, resistance: { from: 0.033, to: 0.082 } },
    ],
    load: { name: { en: 'fridge', de: 'Kühlschrank' }, resistance: { from: 2.7, to: 4.7 } },
  },
  {
    id: 'motorhome',
    setting: {
      en: 'On a motorhome a solar panel on the roof charges the leisure battery while the fridge runs from both.',
      de: 'Auf einem Wohnmobil lädt ein Solarmodul auf dem Dach die Bordbatterie, während der Kühlschrank an beiden läuft.',
    },
    sources: [
      { name: { en: 'solar panel', de: 'Solarmodul' }, neuter: true, voltage: { from: 18, to: 21, step: 0.5 }, resistance: { from: 2.2, to: 4.7 } },
      { name: { en: 'leisure battery', de: 'Bordbatterie' }, voltage: { from: 12.6, to: 12.8, step: 0.1 }, resistance: { from: 0.01, to: 0.047 } },
    ],
    load: { name: { en: 'fridge', de: 'Kühlschrank' }, resistance: { from: 2.7, to: 4.7 } },
  },
]);
