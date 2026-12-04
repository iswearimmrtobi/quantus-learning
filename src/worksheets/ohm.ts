import { loop, part } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, engine, isNice, ohms, significant, stepped, volts } from '../generate/values';
import type { Localized } from '../texts';
import type { Named, Station, Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { OHM, QUANTITIES, UNITS } from './cards';
import { askedStation, CAPTION, INTRO, ownStation, PLACEHOLDER } from './common';
import { capital, writer, type Language } from './text';

/**
 * B1 Ohm's law: voltage, current and resistance of one resistive load on one source, and nothing
 * else (power and energy are B2's). Every load is one whose resistance stays when the voltage
 * changes: a heating wire, a heating element, a resistor; no motor, no charger, no bulb. The task
 * gives two of the three; the third is asked.
 */

interface Scenario {
  id: string;
  /** The frames' labels: the source and the load. */
  source: Localized;
  device: Localized;
  /** How the text names the load, with its article: as subject, as object, and where a voltage is (“across …”, „an …“). */
  names: Record<Language, { device: string; object: string; at: string }>;
  setting: Localized;
  /** Voltages it may run at, volts. */
  u: number[];
  /** The current it draws, amperes: from, to, step. */
  current: [number, number, number];
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'cutter',
    source: { en: 'Power supply', de: 'Netzteil' },
    device: { en: 'Heating wire', de: 'Heizdraht' },
    names: { en: { device: 'the heating wire', object: 'the heating wire', at: 'across the heating wire' }, de: { device: 'der Heizdraht', object: 'den Heizdraht', at: 'am Heizdraht' } },
    setting: { en: 'A hot-wire cutter melts its way through a block of foam.', de: 'Ein Styroporschneider schmilzt sich mit einem heißen Draht durch einen Block Styropor.' },
    u: [6, 9, 12],
    current: [1, 4, 0.5],
  },
  {
    id: 'toaster',
    source: { en: 'Socket', de: 'Steckdose' },
    device: { en: 'Heating element', de: 'Heizelement' },
    names: { en: { device: 'the heating element', object: 'the heating element', at: 'across the heating element' }, de: { device: 'das Heizelement', object: 'das Heizelement', at: 'am Heizelement' } },
    setting: { en: 'A toaster browns two slices of bread with its heating element.', de: 'Ein Toaster bräunt zwei Scheiben Brot mit seinem Heizelement.' },
    u: [230],
    current: [2.5, 5.5, 0.1],
  },
  {
    id: 'rear-window',
    source: { en: 'Car battery', de: 'Autobatterie' },
    device: { en: 'Rear-window heater', de: 'Heckscheibenheizung' },
    names: { en: { device: 'the rear-window heater', object: 'the rear-window heater', at: 'across the rear-window heater' }, de: { device: 'die Heckscheibenheizung', object: 'die Heckscheibenheizung', at: 'an der Heckscheibenheizung' } },
    setting: { en: 'The thin wires of a car’s rear-window heater clear the misted glass.', de: 'Die feinen Drähte der Heckscheibenheizung eines Autos befreien die beschlagene Scheibe.' },
    u: [12],
    current: [5, 12, 0.5],
  },
  {
    id: 'blanket',
    source: { en: 'Socket in the car', de: 'Bordsteckdose' },
    device: { en: 'Heated blanket', de: 'Heizdecke' },
    names: { en: { device: 'the heated blanket', object: 'the heated blanket', at: 'across the heated blanket' }, de: { device: 'die Heizdecke', object: 'die Heizdecke', at: 'an der Heizdecke' } },
    setting: { en: 'A heated blanket keeps a passenger warm on a winter drive.', de: 'Eine Heizdecke hält auf einer Winterfahrt den Beifahrer warm.' },
    u: [12],
    current: [2, 5, 0.5],
  },
  {
    id: 'soldering',
    source: { en: 'Soldering station', de: 'Lötstation' },
    device: { en: 'Heating element', de: 'Heizelement' },
    names: { en: { device: 'the heating element', object: 'the heating element', at: 'across the heating element' }, de: { device: 'das Heizelement', object: 'das Heizelement', at: 'am Heizelement' } },
    setting: { en: 'A soldering iron heats its tip with a heating element fed by its station.', de: 'Ein Lötkolben heizt seine Spitze mit einem Heizelement, das seine Station speist.' },
    u: [12, 24],
    current: [1, 3, 0.1],
  },
  {
    id: 'breadboard',
    source: { en: 'Lab supply', de: 'Labornetzteil' },
    device: { en: 'Component', de: 'Bauteil' },
    names: { en: { device: 'the component', object: 'the component', at: 'across the component' }, de: { device: 'das Bauteil', object: 'das Bauteil', at: 'am Bauteil' } },
    setting: { en: 'On a breadboard a component of unknown kind hangs on a lab supply; it behaves like a resistor.', de: 'Auf einem Steckbrett hängt ein Bauteil an einem Labornetzteil; es verhält sich wie ein Widerstand.' },
    u: [3, 5, 9, 12],
    current: [0.002, 0.05, 0.001],
  },
];

/** What the task gives: two of voltage, current and resistance; the third is asked. */
export const GIVEN: Variant[] = [
  { id: 'ui', label: { en: 'Voltage and current', de: 'Spannung und Strom' } },
  { id: 'ur', label: { en: 'Voltage and resistance', de: 'Spannung und Widerstand' } },
  { id: 'ir', label: { en: 'Current and resistance', de: 'Strom und Widerstand' } },
];

type Quantity = 'voltage' | 'current' | 'resistance';

/** What each variant asks. */
const ASKED: Record<string, Quantity> = { ui: 'resistance', ur: 'current', ir: 'voltage' };

/** The values of a task, and the resistance exactly, as a fraction Quantus reads. */
interface Values {
  u: number;
  i: number;
  r: number;
  exactR: string;
}

/** Draws until what the task gives comes out with few digits; what is asked may have any. */
function drawValues(random: Random, scenario: Scenario, given: string): Values {
  return drawUntil(
    () => {
      const u = random.pick(scenario.u);
      const i = stepped(random, ...scenario.current);
      return { u, i, r: significant(u / i, 12), exactR: `\\frac{${u}}{${i}}\\Omega` };
    },
    (v) => (given === 'ui' ? isNice(v.i, 3) : given === 'ur' ? isNice(v.r, 3) : isNice(v.i, 3) && isNice(v.r, 3)),
  );
}

type Say = ReturnType<typeof writer<'u' | 'i' | 'r'>>;

/** What happens, and the two values the task gives. */
function scenarioText(scenario: Scenario, given: string, say: Say): Localized {
  const { en, de } = scenario.names;
  switch (given) {
    case 'ur':
      return say(
        (v) => `${scenario.setting.en} ${capital(en.device)} has a resistance of $${v.r}$ and runs at $${v.u}$.`,
        (v) => `${scenario.setting.de} ${capital(de.device)} hat einen Widerstand von $${v.r}$ und liegt an $${v.u}$.`,
      );
    case 'ir':
      return say(
        (v) => `${scenario.setting.en} ${capital(en.device)} has a resistance of $${v.r}$; a current of $${v.i}$ flows through it.`,
        (v) => `${scenario.setting.de} ${capital(de.device)} hat einen Widerstand von $${v.r}$; es fließt ein Strom von $${v.i}$.`,
      );
    default:
      return say(
        (v) => `${scenario.setting.en} ${capital(en.device)} runs at $${v.u}$ and draws a current of $${v.i}$.`,
        (v) => `${scenario.setting.de} ${capital(de.device)} liegt an $${v.u}$ und nimmt einen Strom von $${v.i}$ auf.`,
      );
  }
}

/** The ids of the parts: the source and the load. */
export const SOURCE = 'U';
export const DEVICE = 'R';

/** The quantities under the keys the texts write (`\sym{i}`). */
const NAMED: Record<Quantity, Named> = {
  voltage: { id: 'u', symbol: 'U' },
  current: { id: 'i', symbol: 'I' },
  resistance: { id: 'r', symbol: 'R' },
};

/** A5: the two values the text gives, each to its symbol. */
function givenStation(given: string, say: Say): Station {
  const value = (key: 'u' | 'i' | 'r') => say((v) => v[key], (v) => v[key]);
  const keys: ('u' | 'i' | 'r')[] = given === 'ui' ? ['u', 'i'] : given === 'ur' ? ['u', 'r'] : ['i', 'r'];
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
      items: keys.map((key) => ({ value: value(key), answers: [key] })),
    },
    cards: ['quantities'],
    hints: [
      { text: { en: 'Look at the unit of each value.', de: 'Sieh dir die Einheit jedes Werts an.' } },
      { text: { en: 'Volts are a voltage, amperes a current, ohms a resistance.', de: 'Volt ist eine Spannung, Ampere ein Strom, Ohm ein Widerstand.' }, card: 'quantities' },
      { text: { en: 'A prefix such as m or k does not change the quantity: mA is still a current.', de: 'Ein Vorsatz wie m oder k ändert die Größe nicht: mA ist immer noch ein Strom.' }, card: 'units' },
    ],
    solution: { en: 'Each value goes to its quantity:', de: 'Jeder Wert gehört zu seiner Größe:' },
  };
}

/** A10: the quantity asked, from the two given, with the hints for the way there. */
function calculation(asked: Quantity, scenario: Scenario, say: Say): Station {
  const { en, de } = scenario.names;
  const ways: Record<Quantity, { title: Localized; question: Localized; formula: string; solution: Localized }> = {
    resistance: {
      title: { en: 'Resistance $\\sym{r}$', de: 'Widerstand $\\sym{r}$' },
      question: { en: `What resistance does ${en.device} have?`, de: `Welchen Widerstand hat ${de.device}?` },
      formula: '\\sym{r} = \\frac{\\sym{u}}{\\sym{i}}',
      solution: say((v) => `$\\sym{r} = \\frac{${v.u}}{${v.i}}$`, (v) => `$\\sym{r} = \\frac{${v.u}}{${v.i}}$`),
    },
    current: {
      title: { en: 'Current $\\sym{i}$', de: 'Strom $\\sym{i}$' },
      question: { en: `What current flows through ${en.object}?`, de: `Welcher Strom fließt durch ${de.object}?` },
      formula: '\\sym{i} = \\frac{\\sym{u}}{\\sym{r}}',
      solution: say((v) => `$\\sym{i} = \\frac{${v.u}}{${v.r}}$`, (v) => `$\\sym{i} = \\frac{${v.u}}{${v.r}}$`),
    },
    voltage: {
      title: { en: 'Voltage $\\sym{u}$', de: 'Spannung $\\sym{u}$' },
      question: { en: `What voltage is ${en.at}?`, de: `Welche Spannung liegt ${de.at}?` },
      formula: '\\sym{u} = \\sym{r} \\cdot \\sym{i}',
      solution: say((v) => `$\\sym{u} = ${v.r} \\cdot ${v.i}$`, (v) => `$\\sym{u} = ${v.r} \\cdot ${v.i}$`),
    },
  };
  const way = ways[asked];
  return {
    id: asked,
    kind: 'A10',
    title: way.title,
    question: way.question,
    check: { type: 'value', part: DEVICE, quantity: asked },
    placeholder: PLACEHOLDER[asked],
    after: ['given', 'asked'],
    cards: ['ohm'],
    hints: [
      { text: { en: 'Which law links voltage, current and resistance?', de: 'Welches Gesetz verbindet Spannung, Strom und Widerstand?' }, card: 'ohm' },
      { text: { en: "Ohm's law, solved for what is asked.", de: 'Das ohmsche Gesetz, nach der gesuchten Größe umgestellt.' }, card: 'ohm' },
      { text: { en: `$${way.formula}$`, de: `$${way.formula}$` } },
    ],
    solution: way.solution,
  };
}

/** A14: the current worked out, in milliamperes. */
function milliamperes(asked: Quantity): Station {
  return {
    id: 'milliamperes',
    kind: 'A14',
    title: { en: 'The current in milliamperes', de: 'Der Strom in Milliampere' },
    question: { en: 'Give the current in milliamperes.', de: 'Gib den Strom in Milliampere an.' },
    check: { type: 'value', part: DEVICE, quantity: 'current', unit: 'mA' },
    placeholder: '250mA',
    after: [asked === 'current' ? 'current' : 'given'],
    cards: ['units'],
    hints: [
      { text: { en: 'What does the “m” in mA stand for?', de: 'Wofür steht das „m“ in mA?' } },
      { text: { en: 'Milli is a thousandth: $1\\,\\mathrm{A} = 1000\\,\\mathrm{mA}$.', de: 'Milli ist ein Tausendstel: $1\\,\\mathrm{A} = 1000\\,\\mathrm{mA}$.' }, card: 'units' },
      { text: { en: 'Move the decimal point three places to the right.', de: 'Schiebe das Komma um drei Stellen nach rechts.' } },
    ],
    solution: { en: 'Multiply the value in amperes by 1000.', de: 'Multipliziere den Wert in Ampere mit 1000.' },
  };
}

export function makeOhm(random: Random, given: string): Worksheet {
  const scenario = random.pick(SCENARIOS);
  const values = drawValues(random, scenario, given);
  const say = writer({ u: volts(values.u), i: amperes(values.i), r: ohms(values.r) });
  const { en, de } = scenario.names;
  const asked = ASKED[given] ?? ASKED.ui;
  const circuit = loop(part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(values.u)) }, { id: 'source' }), part({ id: DEVICE, kind: 'resistor', r: values.exactR }, { id: 'device' }));
  const [source, device] = ['source', 'device'].map((id) => circuit.frames.find((f) => f.id === id)!);
  const lower = significant(values.u * 0.8, 3);
  const names: Record<Quantity, Localized> = {
    voltage: { en: `the voltage ${en.at}`, de: `die Spannung ${de.at}` },
    current: { en: `the current through ${en.object}`, de: `den Strom durch ${de.object}` },
    resistance: { en: `the resistance of ${en.object}`, de: 'den Widerstand' },
  };

  // The sub-tasks as on paper, each under its part.
  const tasks: Localized[] = [
    { en: 'Name what is given and what is asked, with symbols.', de: 'Benennen Sie Gegebenes und Gesuchtes mit Formelzeichen.' },
    { en: `Calculate ${names[asked].en}.`, de: `Berechnen Sie ${names[asked].de}.` },
  ];
  // A current worked out below an ampere is asked in milliamperes too; one the text gives is written so already.
  const calculations: Station[] = [calculation(asked, scenario, say), ...(asked === 'current' && values.i < 1 ? [milliamperes(asked)] : []), ownStation(['given'])];

  return {
    id: 'ohm',
    family: 'B1',
    title: { en: "Ohm's law", de: 'Ohmsches Gesetz' },
    intro: INTRO,
    scenario: scenarioText(scenario, given, say),
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      // What the text gives no value for is drawn open: the load known by U and I, the source by I and R.
      ...(given === 'ui' ? { open: [DEVICE] } : given === 'ir' ? { open: [SOURCE] } : {}),
      frames: [
        { ...source, label: scenario.source },
        { ...device, label: scenario.device },
      ],
      frameCards: { source: 'quantities', device: 'ohm' },
      caption: CAPTION,
    },
    parts: [
      {
        title: { en: 'a) Given and asked', de: 'a) Gegeben und gesucht' },
        task: tasks[0],
        stations: [givenStation(given, say), askedStation([NAMED[asked]], ['given'])],
      },
      { title: { en: 'b) Calculation', de: 'b) Berechnung' }, task: tasks[1], stations: calculations },
      {
        title: { en: 'c) Less voltage', de: 'c) Weniger Spannung' },
        stations: [
          {
            id: 'lower',
            kind: 'A7',
            title: { en: 'If the voltage falls', de: 'Wenn die Spannung sinkt' },
            question: writer({ lower: volts(lower) })(
              (v) => `The voltage ${en.at} falls to $${v.lower}$. Does each quantity rise, fall or stay?`,
              (v) => `Die Spannung ${de.at} sinkt auf $${v.lower}$. Steigt, sinkt oder bleibt jede Größe?`,
            ),
            check: {
              type: 'tendency',
              changes: [{ part: SOURCE, set: { u: engine(volts(lower)) } }],
              quantities: random.shuffle([
                { id: 'I', symbol: 'I', part: DEVICE, quantity: 'current' },
                { id: 'R', symbol: 'R', part: DEVICE, quantity: 'resistance' },
              ]),
            },
            after: [asked],
            cards: ['ohm'],
            caption: { en: 'Think through what the lower voltage changes at the load.', de: 'Überlege, was die kleinere Spannung an der Last ändert.' },
            hints: [
              { text: { en: 'Which of the two belongs to the load itself, whatever voltage it gets?', de: 'Welche der beiden Größen gehört zur Last selbst, egal welche Spannung sie bekommt?' }, card: 'quantities' },
              { text: { en: 'The resistance of a heating wire or a resistor stays; with less voltage, less current flows.', de: 'Der Widerstand eines Heizdrahts oder Widerstands bleibt; mit weniger Spannung fließt weniger Strom.' }, card: 'ohm' },
              { text: { en: '$\\sym{i} = \\frac{\\sym{u}}{\\sym{r}}$: the numerator is smaller.', de: '$\\sym{i} = \\frac{\\sym{u}}{\\sym{r}}$: Der Zähler wird kleiner.' } },
            ],
            solution: { en: '$\\sym{r}$ stays, and $\\sym{i} = \\frac{\\sym{u}}{\\sym{r}}$ falls in the same ratio as the voltage.', de: '$\\sym{r}$ bleibt, und $\\sym{i} = \\frac{\\sym{u}}{\\sym{r}}$ sinkt im selben Verhältnis wie die Spannung.' },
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
          en: 'At the same voltage, the load is swapped for one with twice the resistance. What current flows now?',
          de: 'Bei derselben Spannung wird die Last gegen eine mit doppeltem Widerstand getauscht. Welcher Strom fließt jetzt?',
        },
        check: { type: 'value', part: DEVICE, quantity: 'current', changes: [{ part: DEVICE, set: { r: `2\\cdot ${values.exactR}` } }] },
        placeholder: PLACEHOLDER.current,
        after: [asked],
        cards: ['ohm'],
        hints: [
          { text: { en: 'What stays the same, and what doubles?', de: 'Was bleibt gleich, und was verdoppelt sich?' } },
          { text: { en: 'The voltage stays; the resistance doubles.', de: 'Die Spannung bleibt; der Widerstand verdoppelt sich.' }, card: 'ohm' },
          { text: { en: '$\\sym{i} = \\frac{\\sym{u}}{2\\sym{r}}$: half the current.', de: '$\\sym{i} = \\frac{\\sym{u}}{2\\sym{r}}$: der halbe Strom.' } },
        ],
        solution: { en: 'Half the current: $\\sym{i} = \\frac{\\sym{u}}{2\\sym{r}}$.', de: 'Der halbe Strom: $\\sym{i} = \\frac{\\sym{u}}{2\\sym{r}}$.' },
      },
    ],
    cards: [QUANTITIES, OHM, UNITS],
  };
}

export const OHM_LAW: WorksheetGenerator = {
  id: 'ohm',
  family: 'B1',
  title: { en: "Ohm's law", de: 'Ohmsches Gesetz' },
  summary: { en: 'Voltage, current and resistance of one load, with U = R·I.', de: 'Spannung, Strom und Widerstand einer Last, mit U = R·I.' },
  given: GIVEN,
  make: makeOhm,
};
