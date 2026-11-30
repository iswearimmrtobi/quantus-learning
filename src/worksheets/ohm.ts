import { loop, part } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, engine, isNice, ohms, significant, stepped, volts, watts } from '../generate/values';
import type { Localized } from '../texts';
import type { Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { OHM, POWER, QUANTITIES, UNITS } from './cards';
import { CAPTION, INTRO } from './common';
import { capital, writer, type Language } from './text';

/**
 * B1 Ohm's law and power: one device on one source. Scenarios from a torch to a toaster; the task
 * gives two of voltage, current, resistance and power, as on the device or its rating plate.
 */

interface Scenario {
  id: string;
  /** The frames' labels: the source and the device. */
  source: Localized;
  device: Localized;
  /** How the text names the device, with its article, as subject and as object, and its pronoun. */
  names: Record<Language, { device: string; object: string; pronoun: string }>;
  setting: Localized;
  /** Voltages it may run at, volts. */
  u: number[];
  /** What it draws: a current in amperes, or a power in watts (a rating plate); from, to, step. */
  current?: [number, number, number];
  power?: [number, number, number];
  /** How long it runs, in hours, as the text says it. */
  time: { hours: number; text: Localized };
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'torch',
    source: { en: 'Battery', de: 'Batterie' },
    device: { en: 'Bulb', de: 'Glühlampe' },
    names: { en: { device: 'the bulb', object: 'the bulb', pronoun: 'it' }, de: { device: 'die Glühlampe', object: 'die Glühlampe', pronoun: 'sie' } },
    setting: { en: 'A torch runs off a battery; its bulb lights the way.', de: 'Eine Taschenlampe läuft mit einer Batterie; ihre Glühlampe leuchtet den Weg aus.' },
    u: [3, 4.5, 6],
    current: [0.2, 0.5, 0.05],
    time: { hours: 2, text: { en: '2 hours', de: '2 Stunden' } },
  },
  {
    id: 'cutter',
    source: { en: 'Power supply', de: 'Netzteil' },
    device: { en: 'Heating wire', de: 'Heizdraht' },
    names: { en: { device: 'the heating wire', object: 'the heating wire', pronoun: 'it' }, de: { device: 'der Heizdraht', object: 'den Heizdraht', pronoun: 'er' } },
    setting: { en: 'A hot-wire cutter melts its way through a block of foam.', de: 'Ein Styroporschneider schmilzt sich mit einem heißen Draht durch einen Block Styropor.' },
    u: [6, 9, 12],
    current: [1, 4, 0.5],
    time: { hours: 0.5, text: { en: '30 minutes', de: '30 Minuten' } },
  },
  {
    id: 'toaster',
    source: { en: 'Socket', de: 'Steckdose' },
    device: { en: 'Toaster', de: 'Toaster' },
    names: { en: { device: 'the toaster', object: 'the toaster', pronoun: 'it' }, de: { device: 'der Toaster', object: 'den Toaster', pronoun: 'er' } },
    setting: { en: 'A toaster browns two slices of bread.', de: 'Ein Toaster bräunt zwei Scheiben Brot.' },
    u: [230],
    power: [600, 1200, 10],
    time: { hours: 0.05, text: { en: '3 minutes', de: '3 Minuten' } },
  },
  {
    id: 'fan',
    source: { en: 'USB port', de: 'USB-Anschluss' },
    device: { en: 'Fan', de: 'Ventilator' },
    names: { en: { device: 'the fan', object: 'the fan', pronoun: 'it' }, de: { device: 'der Ventilator', object: 'den Ventilator', pronoun: 'er' } },
    setting: { en: 'A small desk fan runs off a USB port.', de: 'Ein kleiner Tischventilator läuft an einem USB-Anschluss.' },
    u: [5],
    current: [0.1, 0.5, 0.05],
    time: { hours: 3, text: { en: '3 hours', de: '3 Stunden' } },
  },
  {
    id: 'phone',
    source: { en: 'Charger', de: 'Ladegerät' },
    device: { en: 'Phone', de: 'Handy' },
    names: { en: { device: 'the phone', object: 'the phone', pronoun: 'it' }, de: { device: 'das Handy', object: 'das Handy', pronoun: 'es' } },
    setting: {
      en: 'A phone charges at a fast charger; while it charges, it acts like a resistance.',
      de: 'Ein Handy lädt an einem Schnellladegerät; während es lädt, wirkt es wie ein Widerstand.',
    },
    u: [9, 12],
    current: [1, 2.2, 0.1],
    time: { hours: 1, text: { en: '1 hour', de: '1 Stunde' } },
  },
];

/** What the task gives: voltage and current, voltage and resistance, or the rating plate's voltage and power. */
export const GIVEN: Variant[] = [
  { id: 'ui', label: { en: 'Voltage and current', de: 'Spannung und Strom' } },
  { id: 'ur', label: { en: 'Voltage and resistance', de: 'Spannung und Widerstand' } },
  { id: 'up', label: { en: 'Rating plate: voltage and power', de: 'Typenschild: Spannung und Leistung' } },
];

/** The values of a task, and the resistance exactly, as a fraction Quantus reads. */
interface Values {
  u: number;
  i: number;
  r: number;
  p: number;
  exactR: string;
}

/** Draws until what the task gives comes out with few digits; what is asked may have any. */
function drawValues(random: Random, scenario: Scenario, given: string): Values {
  return drawUntil(
    () => {
      const u = random.pick(scenario.u);
      if (scenario.power) {
        const p = stepped(random, ...scenario.power);
        return { u, p, i: significant(p / u, 12), r: significant((u * u) / p, 12), exactR: `\\frac{${significant(u * u, 12)}}{${p}}\\Omega` };
      }
      const i = stepped(random, ...scenario.current!);
      return { u, i, p: significant(u * i, 12), r: significant(u / i, 12), exactR: `\\frac{${u}}{${i}}\\Omega` };
    },
    (v) => (given === 'ui' ? isNice(v.i, 3) : given === 'ur' ? isNice(v.r, 3) : isNice(v.p, 3)),
  );
}

type Say = ReturnType<typeof writer<'u' | 'i' | 'r' | 'p'>>;

/** What happens, and the two values the task gives. */
function scenarioText(scenario: Scenario, given: string, say: Say): Localized {
  const { en, de } = scenario.names;
  switch (given) {
    case 'ur':
      return say(
        (v) => `${scenario.setting.en} ${capital(en.device)} has a resistance of $${v.r}$ and runs at $${v.u}$.`,
        (v) => `${scenario.setting.de} ${capital(de.device)} hat einen Widerstand von $${v.r}$ und liegt an $${v.u}$.`,
      );
    case 'up':
      return say(
        (v) => `${scenario.setting.en} The rating plate of ${en.object} says: $${v.u}$, $${v.p}$.`,
        (v) => `${scenario.setting.de} Auf dem Typenschild steht: $${v.u}$, $${v.p}$.`,
      );
    default:
      return say(
        (v) => `${scenario.setting.en} ${capital(en.device)} runs at $${v.u}$ and draws a current of $${v.i}$.`,
        (v) => `${scenario.setting.de} ${capital(de.device)} liegt an $${v.u}$ und nimmt einen Strom von $${v.i}$ auf.`,
      );
  }
}

/** The ids of the parts: the source and the device. */
export const SOURCE = 'U';
export const DEVICE = 'R';

export function makeOhm(random: Random, given: string): Worksheet {
  const scenario = random.pick(SCENARIOS);
  const values = drawValues(random, scenario, given);
  const say = writer({ u: volts(values.u), i: amperes(values.i), r: ohms(values.r), p: watts(values.p) });
  const { en, de } = scenario.names;
  const circuit = loop(
    part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(values.u)) }, { id: 'source' }),
    part({ id: DEVICE, kind: 'resistor', r: values.exactR }, { id: 'device' }),
  );
  const [source, device] = ['source', 'device'].map((id) => circuit.frames.find((f) => f.id === id)!);
  const asked = given === 'ui' ? ['resistance', 'power'] : given === 'ur' ? ['current', 'power'] : ['current', 'resistance'];
  const names: Record<string, Localized> = {
    current: { en: 'the current', de: 'den Strom' },
    resistance: { en: 'the resistance', de: 'den Widerstand' },
    power: { en: 'the power', de: 'die Leistung' },
  };

  return {
    id: 'ohm',
    family: 'B1',
    title: { en: "Ohm's law and power", de: 'Ohmsches Gesetz und Leistung' },
    intro: INTRO,
    scenario: scenarioText(scenario, given, say),
    tasks: [
      { en: 'Name what is given and what is asked, with symbols.', de: 'Benennen Sie Gegebenes und Gesuchtes mit Formelzeichen.' },
      {
        en: `Calculate ${names[asked[0]].en} and ${names[asked[1]].en} of ${en.object}.`,
        de: `Berechnen Sie ${names[asked[0]].de} und ${names[asked[1]].de}.`,
      },
      {
        en: `${capital(en.device)} runs for ${scenario.time.text.en}. How much energy does it take?`,
        de: `${capital(de.device)} läuft ${scenario.time.text.de} lang. Wie viel Energie nimmt ${de.pronoun} auf?`,
      },
    ],
    circuit: circuit.elements,
    frames: [
      { ...source, label: scenario.source },
      { ...device, label: scenario.device },
    ],
    frameCards: { source: 'quantities', device: 'ohm' },
    caption: CAPTION,
    parts: [],
    further: [],
    cards: [QUANTITIES, OHM, POWER, UNITS],
  };
}

export const OHM_LAW: WorksheetGenerator = {
  id: 'ohm',
  family: 'B1',
  title: { en: "Ohm's law and power", de: 'Ohmsches Gesetz und Leistung' },
  given: GIVEN,
  make: makeOhm,
};
