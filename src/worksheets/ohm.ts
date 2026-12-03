import { loop, part } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, engine, isNice, ohms, significant, stepped, volts, watts } from '../generate/values';
import type { Localized } from '../texts';
import type { Named, Station, Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { OHM, POWER, QUANTITIES, UNITS } from './cards';
import { askedStation, CAPTION, INTRO, ownStation, PLACEHOLDER } from './common';
import { capital, join, writer, type Language } from './text';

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

type Asked = 'current' | 'resistance' | 'power';

/** What is asked as Gesucht names it: under the keys the texts write (`\sym{i}`), not the word's letter. */
const ASKED_NAMES: Record<Asked, Named> = {
  current: { id: 'i', symbol: 'I' },
  resistance: { id: 'r', symbol: 'R' },
  power: { id: 'p', symbol: 'P' },
};

/** A5: the two values the text gives, each to its symbol. */
function givenStation(given: string, say: Say): Station {
  const value = (key: 'u' | 'i' | 'r' | 'p') => say((v) => v[key], (v) => v[key]);
  const second = given === 'ui' ? 'i' : given === 'ur' ? 'r' : 'p';
  return {
    id: 'given',
    kind: 'A5',
    title: { en: 'What is given?', de: 'Was ist gegeben?' },
    question: { en: 'Which quantity does each value from the text stand for?', de: 'Für welche Größe steht jeder Wert aus dem Text?' },
    check: {
      type: 'assign',
      symbols: [
        { id: 'u', symbol: 'U' },
        { id: 'i', symbol: 'I' },
        { id: 'r', symbol: 'R' },
        { id: 'p', symbol: 'P' },
      ],
      items: [
        { value: value('u'), answers: ['u'] },
        { value: value(second), answers: [second] },
      ],
    },
    cards: ['quantities'],
    hints: [
      { text: { en: 'Look at the unit of each value.', de: 'Sieh dir die Einheit jedes Werts an.' } },
      { text: { en: 'Volts are a voltage, amperes a current, ohms a resistance, watts a power.', de: 'Volt ist eine Spannung, Ampere ein Strom, Ohm ein Widerstand, Watt eine Leistung.' }, card: 'quantities' },
      { text: { en: 'A prefix such as m or k does not change the quantity: mA is still a current.', de: 'Ein Vorsatz wie m oder k ändert die Größe nicht: mA ist immer noch ein Strom.' }, card: 'units' },
    ],
    solution: { en: 'Each value goes to its quantity:', de: 'Jeder Wert gehört zu seiner Größe:' },
  };
}

/** A10: a quantity of the device, from the two given, with the hints for the way there. */
function calculation(asked: Asked, given: string, after: string[], scenario: Scenario, say: Say): Station {
  const { en, de } = scenario.names;
  const titles: Record<Asked, Localized> = {
    current: { en: 'Current $\\sym{i}$', de: 'Strom $\\sym{i}$' },
    resistance: { en: 'Resistance $\\sym{r}$', de: 'Widerstand $\\sym{r}$' },
    power: { en: 'Power $\\sym{p}$', de: 'Leistung $\\sym{p}$' },
  };
  const questions: Record<Asked, Localized> = {
    current: { en: `What current flows through ${en.object}?`, de: `Welcher Strom fließt durch ${de.object}?` },
    resistance: { en: `What resistance does ${en.device} have?`, de: `Welchen Widerstand hat ${de.device}?` },
    power: { en: `What power does ${en.device} draw?`, de: `Welche Leistung nimmt ${de.device} auf?` },
  };
  const ohm = (formula: string): Station['hints'] => [
    { text: { en: 'Which law links voltage, current and resistance?', de: 'Welches Gesetz verbindet Spannung, Strom und Widerstand?' }, card: 'ohm' },
    { text: { en: "Ohm's law, solved for what is asked.", de: 'Das ohmsche Gesetz, nach der gesuchten Größe umgestellt.' }, card: 'ohm' },
    { text: { en: `$${formula}$`, de: `$${formula}$` } },
  ];
  const power = (formula: string): Station['hints'] => [
    { text: { en: 'What links power, voltage and current?', de: 'Was verbindet Leistung, Spannung und Strom?' }, card: 'power' },
    { text: { en: 'Power is voltage times current.', de: 'Leistung ist Spannung mal Strom.' }, card: 'power' },
    { text: { en: `$${formula}$`, de: `$${formula}$` } },
  ];
  // The way from the two given to what is asked.
  const ways: Record<string, { hints: Station['hints']; solution: Localized }> = {
    'ui-resistance': { hints: ohm('\\sym{r} = \\frac{\\sym{u}}{\\sym{i}}'), solution: say((v) => `$\\sym{r} = \\frac{${v.u}}{${v.i}}$`, (v) => `$\\sym{r} = \\frac{${v.u}}{${v.i}}$`) },
    'ui-power': { hints: power('\\sym{p} = \\sym{u} \\cdot \\sym{i}'), solution: say((v) => `$\\sym{p} = ${v.u} \\cdot ${v.i}$`, (v) => `$\\sym{p} = ${v.u} \\cdot ${v.i}$`) },
    'ur-current': { hints: ohm('\\sym{i} = \\frac{\\sym{u}}{\\sym{r}}'), solution: say((v) => `$\\sym{i} = \\frac{${v.u}}{${v.r}}$`, (v) => `$\\sym{i} = \\frac{${v.u}}{${v.r}}$`) },
    'ur-power': {
      hints: power('\\sym{p} = \\sym{u} \\cdot \\sym{i} = \\frac{\\sym{u}^2}{\\sym{r}}'),
      solution: say((v) => `$\\sym{p} = \\frac{(${v.u})^2}{${v.r}}$`, (v) => `$\\sym{p} = \\frac{(${v.u})^2}{${v.r}}$`),
    },
    'up-current': { hints: power('\\sym{i} = \\frac{\\sym{p}}{\\sym{u}}'), solution: say((v) => `$\\sym{i} = \\frac{${v.p}}{${v.u}}$`, (v) => `$\\sym{i} = \\frac{${v.p}}{${v.u}}$`) },
    'up-resistance': {
      hints: ohm('\\sym{r} = \\frac{\\sym{u}}{\\sym{i}} = \\frac{\\sym{u}^2}{\\sym{p}}'),
      solution: say((v) => `$\\sym{r} = \\frac{(${v.u})^2}{${v.p}}$`, (v) => `$\\sym{r} = \\frac{(${v.u})^2}{${v.p}}$`),
    },
  };
  const way = ways[`${given}-${asked}`];
  return {
    id: asked,
    kind: 'A10',
    title: titles[asked],
    question: questions[asked],
    check: { type: 'value', part: DEVICE, quantity: asked },
    placeholder: PLACEHOLDER[asked],
    after,
    cards: [asked === 'power' || given === 'up' ? 'power' : 'ohm'],
    hints: way.hints,
    solution: way.solution,
  };
}

/** The stations: given; the two asked, a current in mA, the energy, one's own; a lower voltage; double the resistance. */
function stationsOf(random: Random, given: string, scenario: Scenario, values: Values, say: Say, asked: Asked[], tasks: Localized[]): Pick<Worksheet, 'parts' | 'further'> {
  const { en, de } = scenario.names;
  const lower = significant(values.u * 0.8, 3);
  const time = scenario.time;
  return {
    parts: [
      {
        title: { en: 'a) Given and asked', de: 'a) Gegeben und gesucht' },
        task: tasks[0],
        stations: [
          givenStation(given, say),
          askedStation(
            [
              ...asked.map((quantity) => ASKED_NAMES[quantity]),
              { id: 'w', symbol: 'W', names: ['W', 'E'] },
            ],
            ['given'],
          ),
        ],
      },
      {
        title: { en: 'b) Calculation', de: 'b) Berechnung' },
        task: join(tasks[1], tasks[2]),
        stations: [
          calculation(asked[0], given, ['given', 'asked'], scenario, say),
          calculation(asked[1], given, [asked[0]], scenario, say),
          {
            id: 'milliamperes',
            kind: 'A14',
            title: { en: 'The current in milliamperes', de: 'Der Strom in Milliampere' },
            question: { en: 'Give the current through the device in milliamperes.', de: 'Gib den Strom durch das Gerät in Milliampere an.' },
            check: { type: 'value', part: DEVICE, quantity: 'current', unit: 'mA' },
            placeholder: '250mA',
            after: [asked.includes('current') ? 'current' : 'given'],
            cards: ['units'],
            hints: [
              { text: { en: 'What does the “m” in mA stand for?', de: 'Wofür steht das „m“ in mA?' } },
              { text: { en: 'Milli is a thousandth: $1\\,\\mathrm{A} = 1000\\,\\mathrm{mA}$.', de: 'Milli ist ein Tausendstel: $1\\,\\mathrm{A} = 1000\\,\\mathrm{mA}$.' }, card: 'units' },
              { text: { en: 'Move the decimal point three places to the right.', de: 'Schiebe das Komma um drei Stellen nach rechts.' } },
            ],
            solution: { en: 'Multiply the value in amperes by 1000.', de: 'Multipliziere den Wert in Ampere mit 1000.' },
          },
          {
            id: 'energy',
            kind: 'A14',
            title: { en: 'Energy', de: 'Energie' },
            question: {
              en: `How much energy does ${en.device} use in ${time.text.en}? Give it in watt-hours.`,
              de: `Wie viel Energie nimmt ${de.device} in ${time.text.de} auf? Gib sie in Wattstunden an.`,
            },
            check: { type: 'value', expected: `${engine(watts(values.p))}\\cdot ${time.hours}\\,\\mathrm{h}`, unit: 'Wh' },
            placeholder: '10Wh',
            after: [asked.includes('power') ? 'power' : asked[1]],
            cards: ['power'],
            hints: [
              { text: { en: 'Energy is power times time.', de: 'Energie ist Leistung mal Zeit.' }, card: 'power' },
              { text: { en: 'Convert the time to hours.', de: 'Rechne die Zeit in Stunden um.' }, card: 'units' },
              { text: { en: '$\\sym{w} = \\sym{p} \\cdot t$; watts times hours give watt-hours.', de: '$\\sym{w} = \\sym{p} \\cdot t$; Watt mal Stunden ergibt Wattstunden.' } },
            ],
            solution: say(
              (v) => `$\\sym{w} = ${v.p} \\cdot ${time.hours}\\,\\mathrm{h}$`,
              (v) => `$\\sym{w} = ${v.p} \\cdot ${String(time.hours).replace('.', '{,}')}\\,\\mathrm{h}$`,
            ),
          },
          ownStation(['given']),
        ],
      },
      {
        title: { en: 'c) Less voltage', de: 'c) Weniger Spannung' },
        stations: [
          {
            id: 'lower',
            kind: 'A7',
            title: { en: 'If the voltage falls', de: 'Wenn die Spannung sinkt' },
            question: writer({ lower: volts(lower) })(
              (v) => `The voltage at ${en.object} falls to $${v.lower}$. Does each quantity rise, fall or stay?`,
              (v) => `Die Spannung am Gerät sinkt auf $${v.lower}$. Steigt, sinkt oder bleibt jede Größe?`,
            ),
            check: {
              type: 'tendency',
              changes: [{ part: SOURCE, set: { u: engine(volts(lower)) } }],
              quantities: random.shuffle([
                { id: 'I', symbol: 'I', part: DEVICE, quantity: 'current' },
                { id: 'R', symbol: 'R', part: DEVICE, quantity: 'resistance' },
                { id: 'P', symbol: 'P', part: DEVICE, quantity: 'power' },
              ]),
            },
            after: ['given'],
            cards: ['quantities'],
            caption: { en: 'Think through what the lower voltage changes at the device.', de: 'Überlege, was die kleinere Spannung am Gerät ändert.' },
            hints: [
              { text: { en: 'Which of the three belongs to the device itself?', de: 'Welche der drei Größen gehört zum Gerät selbst?' }, card: 'quantities' },
              { text: { en: 'The resistance stays; with less voltage, less current flows.', de: 'Der Widerstand bleibt; mit weniger Spannung fließt weniger Strom.' }, card: 'ohm' },
              { text: { en: '$\\sym{p} = \\sym{u} \\cdot \\sym{i}$: both factors are smaller.', de: '$\\sym{p} = \\sym{u} \\cdot \\sym{i}$: Beide Faktoren werden kleiner.' } },
            ],
            solution: {
              en: '$\\sym{r}$ stays, $\\sym{i} = \\frac{\\sym{u}}{\\sym{r}}$ falls, and $\\sym{p} = \\sym{u} \\cdot \\sym{i}$ falls even more.',
              de: '$\\sym{r}$ bleibt, $\\sym{i} = \\frac{\\sym{u}}{\\sym{r}}$ sinkt, und $\\sym{p} = \\sym{u} \\cdot \\sym{i}$ sinkt noch stärker.',
            },
          },
        ],
      },
    ],
    further: [
      {
        id: 'double',
        kind: 'A22',
        title: { en: 'Twice the resistance', de: 'Doppelter Widerstand' },
        question: {
          en: `${capital(en.device)} is swapped for one with twice the resistance, at the same voltage. What power does it draw?`,
          de: `${capital(de.device)} wird gegen ein Gerät mit doppeltem Widerstand getauscht, an derselben Spannung. Welche Leistung nimmt es auf?`,
        },
        check: { type: 'value', part: DEVICE, quantity: 'power', changes: [{ part: DEVICE, set: { r: `2\\cdot ${values.exactR}`, ratedU: undefined, ratedP: undefined } }] },
        placeholder: PLACEHOLDER.power,
        after: [asked.includes('power') ? 'power' : asked[1]],
        cards: ['power'],
        hints: [
          { text: { en: 'At the same voltage, what does twice the resistance do to the current?', de: 'Was macht der doppelte Widerstand bei gleicher Spannung mit dem Strom?' } },
          { text: { en: 'Half the current flows, at the same voltage.', de: 'Es fließt der halbe Strom, bei gleicher Spannung.' }, card: 'ohm' },
          { text: { en: '$\\sym{p} = \\frac{\\sym{u}^2}{\\sym{r}}$: twice $\\sym{r}$ gives half the power.', de: '$\\sym{p} = \\frac{\\sym{u}^2}{\\sym{r}}$: doppeltes $\\sym{r}$ ergibt die halbe Leistung.' }, card: 'power' },
        ],
        solution: { en: 'Half the power: $\\sym{p} = \\frac{\\sym{u}^2}{2\\sym{r}}$.', de: 'Die halbe Leistung: $\\sym{p} = \\frac{\\sym{u}^2}{2\\sym{r}}$.' },
      },
    ],
  };
}

export function makeOhm(random: Random, given: string): Worksheet {
  const scenario = random.pick(SCENARIOS);
  const values = drawValues(random, scenario, given);
  const say = writer({ u: volts(values.u), i: amperes(values.i), r: ohms(values.r), p: watts(values.p) });
  const { en, de } = scenario.names;
  const circuit = loop(
    part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(values.u)) }, { id: 'source' }),
    // As the text gives it: a rating plate, a resistance, or (known by U and I) no value: open.
    part({ id: DEVICE, kind: 'resistor', ...(given === 'up' ? { ratedU: engine(volts(values.u)), ratedP: engine(watts(values.p)) } : { r: values.exactR }) }, { id: 'device' }),
  );
  const [source, device] = ['source', 'device'].map((id) => circuit.frames.find((f) => f.id === id)!);
  const asked: Asked[] = given === 'ui' ? ['resistance', 'power'] : given === 'ur' ? ['current', 'power'] : ['current', 'resistance'];
  const names: Record<string, Localized> = {
    current: { en: 'the current', de: 'den Strom' },
    resistance: { en: 'the resistance', de: 'den Widerstand' },
    power: { en: 'the power', de: 'die Leistung' },
  };

  // The sub-tasks as on paper, each under its part.
  const tasks: Localized[] = [
    { en: 'Name what is given and what is asked, with symbols.', de: 'Benennen Sie Gegebenes und Gesuchtes mit Formelzeichen.' },
    {
      en: `Calculate ${names[asked[0]].en} and ${names[asked[1]].en} of ${en.object}.`,
      de: `Berechnen Sie ${names[asked[0]].de} und ${names[asked[1]].de}.`,
    },
    {
      en: `${capital(en.device)} runs for ${scenario.time.text.en}. How much energy does it use?`,
      de: `${capital(de.device)} läuft ${scenario.time.text.de} lang. Wie viel Energie nimmt ${de.pronoun} auf?`,
    },
  ];
  return {
    id: 'ohm',
    family: 'B1',
    title: { en: "Ohm's law and power", de: 'Ohmsches Gesetz und Leistung' },
    intro: INTRO,
    scenario: scenarioText(scenario, given, say),
    circuit: circuit.elements,
    ...(given === 'ui' ? { open: [DEVICE] } : {}),
    frames: [
      { ...source, label: scenario.source },
      { ...device, label: scenario.device },
    ],
    frameCards: { source: 'quantities', device: 'ohm' },
    caption: CAPTION,
    ...stationsOf(random, given, scenario, values, say, asked, tasks),
    cards: [QUANTITIES, OHM, POWER, UNITS],
  };
}

export const OHM_LAW: WorksheetGenerator = {
  id: 'ohm',
  family: 'B1',
  title: { en: "Ohm's law and power", de: 'Ohmsches Gesetz und Leistung' },
  summary: { en: 'Voltage, current and resistance with U = R·I, and the power a device draws.', de: 'Spannung, Strom und Widerstand mit U = R·I, und die Leistung eines Geräts.' },
  given: GIVEN,
  make: makeOhm,
};
