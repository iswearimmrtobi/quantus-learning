import { circuitKit } from '@quantus/circuit/kit';
import { terminals, type EditorElement } from '@quantus/circuit/model';
import { frameLayouts } from '@quantus/schematic/frames';
import { loop, part, series, turnedElements, type Circuit, type LaidFrame } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, engine, isNice, ohms, significant, stepped, volts } from '../generate/values';
import type { Localized } from '../texts';
import type { GivenValue, InfoCard, ModelOption, Station, Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { ARROWS_CARD, LOOP_CARD, OHM } from './cards';
import { CAPTION, INTRO, ownStation, PLACEHOLDER } from './common';
import { capital, writer, type Language } from './text';

/**
 * B6 Real sources (the example worksheet): a battery as a source voltage U_q behind an inner
 * resistance R_i, feeding a load R_L. Scenarios from a motorhome to an e-bike; the task gives the
 * battery's values, or what a voltmeter shows with and without the load, or its datasheet.
 */

interface Scenario {
  id: string;
  /** The frames' labels: the battery and the load. */
  source: Localized;
  load: Localized;
  /**
   * How the text names them, with their article: the battery as subject (`source`) and as object
   * (`object`), what a voltmeter is put to (`at`); the load as subject and object, and where power
   * arrives (`toLoad`, "beim Kühlschrank").
   */
  names: Record<Language, { source: string; object: string; at: string; load: string; loadObject: string; toLoad: string }>;
  /** What happens, before any value. */
  setting: Localized;
  /** Open-circuit voltages it may have, volts: what a full battery of the kind shows. */
  uq: number[];
  /** Its inner resistance in ohms, and the current the load draws in amperes: from, to, step. */
  ri: [number, number, number];
  current: [number, number, number];
  /** How a second battery of the kind is added: two in series for more voltage, in parallel for more current. */
  pair: 'series' | 'parallel';
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'motorhome',
    source: { en: 'Leisure battery', de: 'Bordbatterie' },
    load: { en: 'Fridge', de: 'Kühlschrank' },
    names: {
      en: { source: 'the leisure battery', object: 'the leisure battery', at: 'at the leisure battery', load: 'the fridge', loadObject: 'the fridge', toLoad: 'the fridge' },
      de: { source: 'die Bordbatterie', object: 'die Bordbatterie', at: 'an der Bordbatterie', load: 'der Kühlschrank', loadObject: 'den Kühlschrank', toLoad: 'beim Kühlschrank' },
    },
    setting: { en: 'In a motorhome the fridge runs off the leisure battery.', de: 'In einem Wohnmobil läuft der Kühlschrank an der Bordbatterie.' },
    uq: [12.6, 12.7, 12.8],
    ri: [0.01, 0.05, 0.005],
    current: [3, 8, 0.5],
    pair: 'parallel',
  },
  {
    id: 'drill',
    source: { en: 'Battery pack', de: 'Akku' },
    load: { en: 'Motor', de: 'Motor' },
    names: {
      en: { source: 'the battery pack', object: 'the battery pack', at: 'at the battery pack', load: 'the motor', loadObject: 'the motor', toLoad: 'the motor' },
      de: { source: 'der Akku', object: 'den Akku', at: 'am Akku', load: 'der Motor', loadObject: 'den Motor', toLoad: 'beim Motor' },
    },
    setting: { en: 'A cordless drill drives a long screw into hard wood.', de: 'Ein Akkuschrauber dreht eine lange Schraube in Hartholz.' },
    uq: [18, 19, 20],
    ri: [0.05, 0.15, 0.01],
    current: [8, 20, 1],
    pair: 'series',
  },
  {
    id: 'car',
    source: { en: 'Car battery', de: 'Autobatterie' },
    load: { en: 'Starter', de: 'Anlasser' },
    names: {
      en: { source: 'the car battery', object: 'the car battery', at: 'at the car battery', load: 'the starter motor', loadObject: 'the starter motor', toLoad: 'the starter motor' },
      de: { source: 'die Autobatterie', object: 'die Autobatterie', at: 'an der Autobatterie', load: 'der Anlasser', loadObject: 'den Anlasser', toLoad: 'beim Anlasser' },
    },
    setting: { en: 'On a cold morning a car is started.', de: 'An einem kalten Morgen wird ein Auto gestartet.' },
    uq: [12.4, 12.6, 12.8],
    ri: [0.005, 0.015, 0.001],
    current: [100, 250, 10],
    pair: 'parallel',
  },
  {
    id: 'block',
    source: { en: '9 V battery', de: '9-V-Block' },
    load: { en: 'Radio', de: 'Radio' },
    names: {
      en: { source: 'the 9 V battery', object: 'the 9 V battery', at: 'at the 9 V battery', load: 'the radio', loadObject: 'the radio', toLoad: 'the radio' },
      de: { source: 'der 9-V-Block', object: 'den 9-V-Block', at: 'am 9-V-Block', load: 'das Radio', loadObject: 'das Radio', toLoad: 'beim Radio' },
    },
    setting: { en: 'A small radio runs off a 9 V battery.', de: 'Ein kleines Radio läuft mit einem 9-V-Block.' },
    uq: [9, 9.2, 9.4, 9.5],
    ri: [1, 3, 0.5],
    current: [0.02, 0.1, 0.01],
    pair: 'series',
  },
  {
    id: 'ebike',
    source: { en: 'Battery', de: 'Akku' },
    load: { en: 'Motor', de: 'Motor' },
    names: {
      en: { source: 'the battery', object: 'the battery', at: 'at the battery', load: 'the motor', loadObject: 'the motor', toLoad: 'the motor' },
      de: { source: 'der Akku', object: 'den Akku', at: 'am Akku', load: 'der Motor', loadObject: 'den Motor', toLoad: 'beim Motor' },
    },
    setting: { en: 'An e-bike climbs a steep hill.', de: 'Ein E-Bike fährt einen steilen Berg hinauf.' },
    uq: [36, 38, 40, 42],
    ri: [0.1, 0.3, 0.02],
    current: [5, 15, 1],
    pair: 'parallel',
  },
];

/**
 * What the task gives (Gegeben): the battery's model and the load; what a voltmeter shows without
 * and with the load, and the current; or the datasheet's open-circuit voltage and short-circuit
 * current, and the load.
 */
export const GIVEN: Variant[] = [
  { id: 'source', label: { en: 'Source voltage, inner and load resistance', de: 'Quellenspannung, Innen- und Lastwiderstand' } },
  { id: 'terminal', label: { en: 'Voltage without and with load, current', de: 'Spannung ohne und mit Last, Strom' } },
  { id: 'short', label: { en: 'Open-circuit voltage and short-circuit current', de: 'Leerlaufspannung und Kurzschlussstrom' } },
];

/** The values of a task: source voltage, inner and load resistance, current, terminal voltage, short-circuit current. */
interface Values {
  uq: number;
  ri: number;
  rl: number;
  i: number;
  ukl: number;
  ik: number;
}

/**
 * Draws the values from the scenario's ranges until they come out sensibly: the battery keeps
 * most of its voltage under load, and what the task gives has few digits; the load resistance,
 * worked out from the voltmeter, may have four.
 */
function drawValues(random: Random, scenario: Scenario, given: string): Values {
  return drawUntil(
    () => {
      const uq = random.pick(scenario.uq);
      const ri = stepped(random, ...scenario.ri);
      const i = stepped(random, ...scenario.current);
      const ukl = significant(uq - i * ri, 10);
      return { uq, ri, i, ukl, rl: significant(ukl / i, 10), ik: significant(uq / ri, 10) };
    },
    (v) => v.ukl > 0.6 * v.uq && isNice(v.rl, given === 'terminal' ? 4 : 3) && (given !== 'short' || isNice(v.ik, 3)),
  );
}

/** The ids of the parts: the source voltage, the inner resistance, the load. */
const UQ = 'Uq';
const RI = 'Ri';
const RL = 'RL';

/** The circuit: the battery's two parts on the left, framed with its terminals A and B; the load on the right. */
function circuitOf(values: Values) {
  return loop(
    series(
      [
        part({ id: UQ, kind: 'voltageSource', u: engine(volts(values.uq)) }),
        part({ id: RI, kind: 'resistor', r: engine(ohms(values.ri)) }),
      ],
      { id: 'battery', terminals: ['A', 'B'] },
    ),
    part({ id: RL, kind: 'resistor', r: engine(ohms(values.rl)) }, { id: 'load' }),
  );
}

const KIT = circuitKit(['voltageSource', 'resistor', 'wire']);

/** A battery of 12 V with 50 mΩ inside, feeding 2 Ω, for the cards. */
const EXAMPLE = circuitOf({ uq: 12, ri: 0.05, rl: 2, i: 0, ukl: 0, ik: 0 }).elements;

/** The info cards: the real source, open circuit and short circuit, power; and Ohm's law. */
export const CARDS: InfoCard[] = [
  {
    id: 'real-source',
    title: { en: 'Real voltage source', de: 'Reale Spannungsquelle' },
    body: [
      {
        en: 'A battery is modelled as an ideal source voltage $U_q$ with an inner resistance $R_i$ in series. Without a load no current flows, and the terminals show $U_q$ itself.',
        de: 'Eine Batterie wird als ideale Quellenspannung $U_q$ mit einem Innenwiderstand $R_i$ in Reihe beschrieben. Ohne Last fließt kein Strom, und an den Klemmen liegt $U_q$ selbst.',
      },
      {
        en: 'With a load the current $I$ also flows through $R_i$: the voltage $R_i \\cdot I$ drops inside the battery and is missing at the terminals. The more current, the lower the terminal voltage $U_{\\mathrm{Kl}}$.',
        de: 'Mit Last fließt der Strom $I$ auch durch $R_i$: Die Spannung $R_i \\cdot I$ fällt in der Batterie ab und fehlt an den Klemmen. Je mehr Strom, desto kleiner die Klemmenspannung $U_{\\mathrm{Kl}}$.',
      },
    ],
    formula: 'U_{\\mathrm{Kl}} = U_q - R_i \\cdot I \\qquad I = \\frac{U_q}{R_i + R_L}',
    figure: { elements: EXAMPLE },
  },
  {
    id: 'open-short',
    title: { en: 'Open circuit and short circuit', de: 'Leerlauf und Kurzschluss' },
    body: [
      {
        en: 'Open circuit: nothing is connected, no current flows, nothing drops across $R_i$. A voltmeter at the terminals shows the open-circuit voltage $U_0 = U_q$.',
        de: 'Leerlauf: Nichts ist angeschlossen, es fließt kein Strom, an $R_i$ fällt nichts ab. Ein Voltmeter an den Klemmen zeigt die Leerlaufspannung $U_0 = U_q$.',
      },
      {
        en: 'Short circuit: the terminals are joined, $R_L = 0$. All of $U_q$ lies across $R_i$, and the short-circuit current $I_k$ flows: the most the battery can give, and dangerous for it.',
        de: 'Kurzschluss: Die Klemmen sind verbunden, $R_L = 0$. Die ganze $U_q$ liegt an $R_i$, und der Kurzschlussstrom $I_k$ fließt: das Höchste, was die Batterie hergibt, und gefährlich für sie.',
      },
      {
        en: 'Two measurements give the inner resistance: from the open-circuit voltage and the short-circuit current, or from the voltage without and with a load.',
        de: 'Zwei Messungen ergeben den Innenwiderstand: aus Leerlaufspannung und Kurzschlussstrom, oder aus der Spannung ohne und mit Last.',
      },
    ],
    formula: 'I_k = \\frac{U_q}{R_i} \\qquad R_i = \\frac{U_q}{I_k} = \\frac{U_0 - U_{\\mathrm{Kl}}}{I}',
  },
  {
    id: 'power',
    title: { en: 'Power and efficiency', de: 'Leistung und Wirkungsgrad' },
    body: [
      {
        en: 'The battery converts $P_q = U_q \\cdot I$; the load takes $P_L = U_{\\mathrm{Kl}} \\cdot I = R_L \\cdot I^2$. The rest heats the battery. The efficiency is the share that reaches the load.',
        de: 'Die Batterie setzt $P_q = U_q \\cdot I$ um; die Last nimmt $P_L = U_{\\mathrm{Kl}} \\cdot I = R_L \\cdot I^2$ auf. Der Rest erwärmt die Batterie. Der Wirkungsgrad ist der Anteil, der bei der Last ankommt.',
      },
      {
        en: 'The load takes the most power when $R_L = R_i$ (load matching). Then only half the power reaches it: $\\eta = 50\\,\%$. Batteries are run far from that, with $R_L \\gg R_i$.',
        de: 'Die Last nimmt die größte Leistung auf, wenn $R_L = R_i$ (Leistungsanpassung). Dann kommt nur die Hälfte bei ihr an: $\\eta = 50\\,\%$. Batterien betreibt man weit davon entfernt, mit $R_L \\gg R_i$.',
      },
    ],
    formula: '\\eta = \\frac{P_L}{P_q} = \\frac{U_{\\mathrm{Kl}}}{U_q} = \\frac{R_L}{R_i + R_L}',
  },
  LOOP_CARD,
  ARROWS_CARD,
  OHM,
];

type Say = ReturnType<typeof writer<'uq' | 'ri' | 'rl' | 'i' | 'ukl' | 'ik'>>;

/** What happens, and what the task gives as it would be on paper. */
function scenarioText(scenario: Scenario, given: string, say: Say) {
  const { en, de } = scenario.names;
  switch (given) {
    case 'terminal':
      return say(
        (v) => `${scenario.setting.en} Without a load, a voltmeter ${en.at} shows $${v.uq}$. With ${en.load} running it shows $${v.ukl}$, and $${v.i}$ flow.`,
        (v) => `${scenario.setting.de} Ohne Last zeigt ein Voltmeter ${de.at} $${v.uq}$. Läuft ${de.load}, zeigt es $${v.ukl}$, und es fließen $${v.i}$.`,
      );
    case 'short':
      return say(
        (v) =>
          `${scenario.setting.en} The datasheet gives ${en.object} an open-circuit voltage of $${v.uq}$ and a short-circuit current of $${v.ik}$; ${en.load} acts as a resistance of $${v.rl}$.`,
        (v) =>
          `${scenario.setting.de} Laut Datenblatt hat ${de.source} eine Leerlaufspannung von $${v.uq}$ und einen Kurzschlussstrom von $${v.ik}$; ${de.load} wirkt wie ein Widerstand von $${v.rl}$.`,
      );
    default:
      return say(
        (v) =>
          `${scenario.setting.en} ${capital(en.source)} has an open-circuit voltage of $${v.uq}$ and an inner resistance of $${v.ri}$; ${en.load} acts as a resistance of $${v.rl}$.`,
        (v) =>
          `${scenario.setting.de} ${capital(de.source)} hat eine Leerlaufspannung von $${v.uq}$ und einen Innenwiderstand von $${v.ri}$; ${de.load} wirkt wie ein Widerstand von $${v.rl}$.`,
      );
  }
}

/** A wire where `element` stands, from its first terminal to its second, under the id given. */
function wireFor(element: EditorElement, id: string): EditorElement {
  const { a, b } = terminals(element);
  return { id, kind: 'wire', x: a!.x, y: a!.y, x2: b!.x, y2: b!.y, rotation: 0 };
}

/**
 * A1: the battery's model and three that do not fit, each put where the frame stands: the
 * source voltage alone (the inner resistance a wire), a current source, the inner resistance alone.
 */
function models(random: Random, circuit: Circuit, battery: LaidFrame, values: Values): ModelOption[] {
  const inside = circuit.elements.filter((e) => battery.members.includes(e.id));
  const [uq, ri] = [inside.find((e) => e.id === UQ)!, inside.find((e) => e.id === RI)!];
  /** The battery with some parts swapped, and its terminals on the parts now there. */
  const swapped = (swaps: [EditorElement, EditorElement][]) => ({
    elements: inside.map((e) => swaps.find(([from]) => from.id === e.id)?.[1] ?? e),
    terminals: battery.terminals.map((t) => ({ ...t, part: swaps.find(([from]) => from.id === t.part)?.[1].id ?? t.part })),
  });
  const options: ModelOption[] = [
    {
      id: 'real',
      label: { en: 'Source voltage $U_q$ with the inner resistance $R_i$ in series', de: 'Quellenspannung $U_q$ mit dem Innenwiderstand $R_i$ in Reihe' },
      ...swapped([]),
      right: true,
    },
    {
      id: 'ideal',
      label: { en: 'Ideal voltage source $U_q$', de: 'Ideale Spannungsquelle $U_q$' },
      ...swapped([[ri, wireFor(ri, 'Wi')]]),
      why: {
        en: 'An ideal source would keep its voltage whatever the current. A real battery’s terminal voltage falls when current flows.',
        de: 'Eine ideale Quelle hielte ihre Spannung bei jedem Strom. Bei einer realen Batterie sinkt die Klemmenspannung, wenn Strom fließt.',
      },
    },
    {
      id: 'current',
      label: { en: 'Ideal current source', de: 'Ideale Stromquelle' },
      ...swapped([
        [uq, { ...uq, id: 'Iq', kind: 'currentSource', u: undefined, i: engine(amperes(values.i)) }],
        [ri, wireFor(ri, 'Wi')],
      ]),
      why: {
        en: 'A battery holds roughly its voltage, not its current: a smaller load draws more current from it.',
        de: 'Eine Batterie hält ungefähr ihre Spannung, nicht ihren Strom: Eine kleinere Last zieht mehr Strom aus ihr.',
      },
    },
    {
      id: 'resistor',
      label: { en: 'The inner resistance $R_i$ alone', de: 'Der Innenwiderstand $R_i$ allein' },
      ...swapped([[uq, wireFor(uq, 'Wq')]]),
      why: {
        en: 'A resistor alone drives no current; the battery needs a source voltage.',
        de: 'Ein Widerstand allein treibt keinen Strom; die Batterie braucht eine Quellenspannung.',
      },
    },
  ];
  // The battery stands in the figure; its picture lies across, so it is not drawn too narrow.
  return random.shuffle(options.map((o) => ({ ...o, picture: turnedElements(o.elements, 3) })));
}

/** A6: why the terminal voltage falls under load. */
function whyDrop(random: Random, scenario: Scenario): Station {
  const { en, de } = scenario.names;
  return {
    id: 'why-drop',
    kind: 'A6',
    title: { en: 'Why the voltage falls', de: 'Warum die Spannung sinkt' },
    question: { en: `Why does the voltage ${en.at} fall when ${en.load} runs?`, de: `Warum sinkt die Spannung ${de.at}, wenn ${de.load} läuft?` },
    check: {
      type: 'choice',
      options: random.shuffle([
        {
          id: 'inner',
          text: {
            en: 'The current also flows through the inner resistance; the voltage that drops across it is missing at the terminals.',
            de: 'Der Strom fließt auch durch den Innenwiderstand; die Spannung, die an ihm abfällt, fehlt an den Klemmen.',
          },
          right: true,
        },
        {
          id: 'source-falls',
          text: { en: 'The source voltage $U_q$ falls as soon as current flows.', de: 'Die Quellenspannung $U_q$ sinkt, sobald Strom fließt.' },
          why: {
            en: 'In the model $U_q$ stays the same; only the drop across $R_i$ grows with the current.',
            de: 'Im Modell bleibt $U_q$ gleich; nur der Spannungsfall an $R_i$ wächst mit dem Strom.',
          },
        },
        {
          id: 'load-first',
          text: { en: 'The load uses up part of the voltage before it reaches the terminals.', de: 'Die Last verbraucht einen Teil der Spannung, bevor sie an den Klemmen ankommt.' },
          why: {
            en: 'The load sits behind the terminals: the voltage across it is the terminal voltage.',
            de: 'Die Last liegt hinter den Klemmen: Die Spannung an ihr ist die Klemmenspannung.',
          },
        },
        {
          id: 'empty',
          text: { en: 'The battery is nearly empty.', de: 'Die Batterie ist fast leer.' },
          why: {
            en: 'A full battery also shows less under load: it is the drop across $R_i$, and it is back when the load is off.',
            de: 'Auch eine volle Batterie zeigt unter Last weniger: Es ist der Spannungsfall an $R_i$, und er verschwindet, wenn die Last aus ist.',
          },
        },
      ]),
    },
    after: ['model'],
    cards: ['real-source'],
    hints: [
      { text: { en: 'Through which parts does the current flow on its way round?', de: 'Durch welche Bauteile fließt der Strom auf seinem Weg?' } },
      { text: { en: 'Also through $R_i$, inside the battery.', de: 'Auch durch $R_i$, in der Batterie.' }, card: 'real-source' },
      { text: { en: '$U_{\\mathrm{Kl}} = U_q - R_i \\cdot I$: the more current, the larger the drop.', de: '$U_{\\mathrm{Kl}} = U_q - R_i \\cdot I$: Je mehr Strom, desto größer der Spannungsfall.' } },
    ],
    solution: {
      en: 'The current also flows through $R_i$; the voltage $R_i \\cdot I$ drops inside the battery and is missing at the terminals.',
      de: 'Der Strom fließt auch durch $R_i$; die Spannung $R_i \\cdot I$ fällt in der Batterie ab und fehlt an den Klemmen.',
    },
  };
}

/** A5: each value from the text to its quantity; which values depends on what is given. */
function givenStation(given: string, say: Say): Station {
  const value = (key: 'uq' | 'ri' | 'rl' | 'i' | 'ukl' | 'ik') => say((v) => v[key], (v) => v[key]);
  const items: GivenValue[] =
    given === 'terminal'
      ? [
          { value: value('uq'), note: { en: 'without a load', de: 'ohne Last' }, answers: ['Uq'] },
          { value: value('ukl'), note: { en: 'with the load running', de: 'mit laufender Last' }, answers: ['Ukl'] },
          { value: value('i'), answers: ['I'] },
        ]
      : given === 'short'
        ? [
            { value: value('uq'), note: { en: 'open-circuit voltage', de: 'Leerlaufspannung' }, answers: ['Uq'] },
            { value: value('ik'), note: { en: 'short-circuit current', de: 'Kurzschlussstrom' }, answers: ['Ik'] },
            { value: value('rl'), note: { en: 'of the load', de: 'der Last' }, answers: ['RL'] },
          ]
        : [
            { value: value('uq'), note: { en: 'open-circuit voltage', de: 'Leerlaufspannung' }, answers: ['Uq'] },
            { value: value('ri'), note: { en: 'inner resistance', de: 'Innenwiderstand' }, answers: ['Ri'] },
            { value: value('rl'), note: { en: 'of the load', de: 'der Last' }, answers: ['RL'] },
          ];
  return {
    id: 'given',
    kind: 'A5',
    title: { en: 'What is given?', de: 'Was ist gegeben?' },
    question: { en: 'Which quantity does each value from the text stand for?', de: 'Für welche Größe steht jeder Wert aus dem Text?' },
    check: {
      type: 'assign',
      symbols: [
        { id: 'Uq', symbol: 'U_q', names: ['U_q', 'U_0'] },
        { id: 'Ri', symbol: 'R_i', names: ['R_i'] },
        { id: 'RL', symbol: 'R_L', names: ['R_L', 'R_a'] },
        { id: 'I', symbol: 'I', names: ['I'] },
        { id: 'Ukl', symbol: 'U_{\\mathrm{Kl}}', names: ['U_{\\mathrm{Kl}}', 'U_K'] },
        { id: 'Ik', symbol: 'I_k', names: ['I_k'] },
      ],
      items,
    },
    cards: ['real-source'],
    hints: [
      { text: { en: 'Look at the unit of each value, and at the words around it in the text.', de: 'Sieh dir die Einheit jedes Werts an, und die Worte um ihn herum im Text.' } },
      {
        text: {
          en: 'Without a load no current flows through $R_i$: a voltmeter then shows $U_q$ itself. With the load it shows the terminal voltage $U_{\\mathrm{Kl}}$.',
          de: 'Ohne Last fließt kein Strom durch $R_i$: Ein Voltmeter zeigt dann $U_q$ selbst. Mit Last zeigt es die Klemmenspannung $U_{\\mathrm{Kl}}$.',
        },
        card: 'real-source',
      },
      {
        text: {
          en: 'The short-circuit current $I_k$ flows only when the terminals are joined; with the load the current $I$ flows.',
          de: 'Der Kurzschlussstrom $I_k$ fließt nur, wenn die Klemmen verbunden sind; mit Last fließt der Strom $I$.',
        },
        card: 'open-short',
      },
    ],
    solution: { en: 'Each value goes to its quantity:', de: 'Jeder Wert gehört zu seiner Größe:' },
  };
}

/**
 * b) The reference arrows on the battery and the load, and the loop rule they give: the terminal
 * voltage is what the loop leaves of $U_q$ behind $R_i$.
 */
function arrowsAndLoop(scenario: Scenario): Station[] {
  return [
    {
      id: 'arrows',
      kind: 'A2',
      title: { en: 'Reference arrows', de: 'Zählpfeile' },
      question: {
        en: `Give the current a current arrow and every part a voltage arrow, in the consumer system (Verbraucherzählpfeilsystem); tap the label of the frame “${scenario.source.en}” for the terminal voltage $U_{\\mathrm{Kl}} = U_{\\mathrm{AB}}$. Choose below which arrow a tap places; a tap again turns it, a third takes it away.`,
        de: `Gib dem Strom einen Strompfeil und jedem Bauteil einen Spannungspfeil, im Verbraucherzählpfeilsystem; tippe die Beschriftung des Rahmens „${scenario.source.de}“ an für die Klemmenspannung $U_{\\mathrm{Kl}} = U_{\\mathrm{AB}}$. Wähle unten, welchen Pfeil ein Tipp setzt; ein weiterer Tipp dreht ihn um, ein dritter nimmt ihn weg.`,
      },
      check: { type: 'arrows', currents: true, voltages: true, system: 'consumer', spans: ['U_{\\mathrm{AB}}'] },
      cards: ['arrows'],
      onFigure: true,
      after: ['model'],
      caption: { en: 'Tap the parts to place arrows.', de: 'Tippe auf die Bauteile, um Pfeile zu setzen.' },
      hints: [
        { text: { en: 'How many currents does a circuit without junctions have?', de: 'Wie viele Ströme hat ein Stromkreis ohne Knoten?' } },
        {
          text: {
            en: 'One: it flows through $U_q$, $R_i$ and the load alike, so one current arrow is enough. Its direction may be either; the sign of the result tells.',
            de: 'Einen: Er fließt durch $U_q$, $R_i$ und die Last gleichermaßen, also genügt ein Strompfeil. Seine Richtung ist frei; das Vorzeichen des Ergebnisses sagt es.',
          },
          card: 'arrows',
        },
        {
          text: {
            en: 'Consumer system: at a resistor the voltage arrow points with the current arrow, at the source against it.',
            de: 'Verbraucherzählpfeilsystem: Am Widerstand zeigt der Spannungspfeil mit dem Strompfeil, an der Quelle gegen ihn.',
          },
          card: 'arrows',
        },
      ],
      solution: {
        en: 'At $R_i$ and the load the voltage arrow points with the current arrow, at $U_q$ against it.',
        de: 'An $R_i$ und an der Last zeigt der Spannungspfeil mit dem Strompfeil, an $U_q$ gegen ihn.',
      },
    },
    {
      id: 'loop-signs',
      kind: 'A8',
      title: { en: 'Signs in the loop rule', de: 'Vorzeichen in der Maschenregel' },
      question: {
        en: 'The loop rule of the circuit, in your voltage arrows: a voltage whose arrow points along the loop counts $+$, one against it $-$. Set the signs.',
        de: 'Die Maschenregel des Stromkreises, in deinen Spannungspfeilen: eine Spannung, deren Pfeil mit dem Umlauf zeigt, zählt $+$, eine dagegen $-$. Setze die Vorzeichen.',
      },
      check: { type: 'signs', rule: 'loop', index: 0 },
      cards: ['loop'],
      after: ['arrows'],
      hints: [
        { text: { en: 'Go round the loop in the direction of its arrow. Which voltage arrows do you meet head on?', de: 'Geh in Richtung des Umlaufpfeils um die Masche. Welchen Spannungspfeilen kommst du entgegen?' } },
        { text: { en: 'Along the loop: $+$; against it: $-$.', de: 'Mit dem Umlauf: $+$; gegen ihn: $-$.' }, card: 'loop' },
        {
          text: {
            en: 'Solved for the terminal voltage it reads $U_{\\mathrm{Kl}} = U_q - U_{Ri}$: what $R_i$ takes is missing at the terminals.',
            de: 'Nach der Klemmenspannung aufgelöst heißt sie $U_{\\mathrm{Kl}} = U_q - U_{Ri}$: Was $R_i$ nimmt, fehlt an den Klemmen.',
          },
          card: 'real-source',
        },
      ],
      solution: { en: 'In your arrows the rule reads:', de: 'In deinen Pfeilen lautet die Regel:' },
    },
  ];
}

/** The stations of part b), as the variant asks: from the model to the load, or back from the measurements. */
function calculations(given: string, scenario: Scenario, say: Say): Station[] {
  const { en, de } = scenario.names;
  const current = (after: string): Station => ({
    id: 'current',
    kind: 'A10',
    title: { en: 'Current $I$', de: 'Strom $I$' },
    question: { en: `Which current flows through ${en.loadObject}?`, de: `Welcher Strom fließt durch ${de.loadObject}?` },
    check: { type: 'value', part: RL, quantity: 'current' },
    placeholder: PLACEHOLDER.current,
    onFigure: true,
    after: [after],
    cards: ['real-source'],
    caption: { en: 'Follow the current from the battery through the load and back.', de: 'Folge dem Strom von der Batterie durch die Last und zurück.' },
    hints: [
      { text: { en: 'Which resistances does the current pass on its way round?', de: 'Durch welche Widerstände muss der Strom auf seinem Weg?' } },
      { text: { en: '$R_i$ and $R_L$ lie in series: their resistances add up.', de: '$R_i$ und $R_L$ liegen in Reihe: Ihre Widerstände addieren sich.' }, card: 'real-source' },
      { text: { en: '$I = \\frac{U_q}{R_i + R_L}$', de: '$I = \\frac{U_q}{R_i + R_L}$' } },
    ],
    solution: say(
      (v) => `$I = \\frac{${v.uq}}{${v.ri} + ${v.rl}}$`,
      (v) => `$I = \\frac{${v.uq}}{${v.ri} + ${v.rl}}$`,
    ),
  });
  const terminal: Station = {
    id: 'terminal-voltage',
    kind: 'A10',
    title: { en: 'Terminal voltage $U_{\\mathrm{Kl}}$', de: 'Klemmenspannung $U_{\\mathrm{Kl}}$' },
    question: { en: 'Which voltage lies between the terminals A and B?', de: 'Welche Spannung liegt zwischen den Klemmen A und B?' },
    check: { type: 'value', part: RL, quantity: 'voltage' },
    placeholder: PLACEHOLDER.voltage,
    after: ['current'],
    cards: ['real-source'],
    hints: [
      { text: { en: 'The terminal voltage is what is left of $U_q$ behind $R_i$.', de: 'Die Klemmenspannung ist, was von $U_q$ hinter $R_i$ übrig bleibt.' } },
      { text: { en: 'It lies across the load as well.', de: 'Sie liegt auch an der Last.' }, card: 'real-source' },
      { text: { en: '$U_{\\mathrm{Kl}} = U_q - R_i \\cdot I = R_L \\cdot I$', de: '$U_{\\mathrm{Kl}} = U_q - R_i \\cdot I = R_L \\cdot I$' } },
    ],
    solution: say(
      (v) => `$U_{\\mathrm{Kl}} = ${v.uq} - ${v.ri} \\cdot I$, or $R_L \\cdot I$.`,
      (v) => `$U_{\\mathrm{Kl}} = ${v.uq} - ${v.ri} \\cdot I$, oder $R_L \\cdot I$.`,
    ),
  };
  const inner = (after: string, fromShort: boolean): Station => ({
    id: 'inner',
    kind: 'A10',
    title: { en: 'Inner resistance $R_i$', de: 'Innenwiderstand $R_i$' },
    question: { en: `Which inner resistance does ${en.object} have?`, de: 'Welchen Innenwiderstand hat die Quelle?' },
    check: { type: 'value', part: RI, quantity: 'resistance' },
    placeholder: PLACEHOLDER.resistance,
    after: [after],
    cards: [fromShort ? 'open-short' : 'ohm'],
    hints: fromShort
      ? [
          { text: { en: 'What limits the current when the terminals are joined?', de: 'Was begrenzt den Strom, wenn die Klemmen verbunden sind?' } },
          { text: { en: 'Only $R_i$; all of $U_q$ lies across it.', de: 'Nur $R_i$; die ganze $U_q$ liegt an ihm.' }, card: 'open-short' },
          { text: { en: '$R_i = \\frac{U_q}{I_k}$', de: '$R_i = \\frac{U_q}{I_k}$' } },
        ]
      : [
          { text: { en: 'You know the voltage across $R_i$ and the current through it.', de: 'Du kennst die Spannung an $R_i$ und den Strom durch ihn.' } },
          { text: { en: "Ohm's law at $R_i$.", de: 'Das ohmsche Gesetz an $R_i$.' }, card: 'ohm' },
          { text: { en: '$R_i = \\frac{U_q - U_{\\mathrm{Kl}}}{I}$', de: '$R_i = \\frac{U_q - U_{\\mathrm{Kl}}}{I}$' }, card: 'open-short' },
        ],
    solution: fromShort
      ? say(
          (v) => `$R_i = \\frac{${v.uq}}{${v.ik}}$`,
          (v) => `$R_i = \\frac{${v.uq}}{${v.ik}}$`,
        )
      : say(
          (v) => `$R_i = \\frac{${v.uq} - ${v.ukl}}{${v.i}}$`,
          (v) => `$R_i = \\frac{${v.uq} - ${v.ukl}}{${v.i}}$`,
        ),
  });

  if (given === 'terminal')
    return [
      {
        id: 'drop',
        kind: 'A10',
        title: { en: 'Voltage across $R_i$', de: 'Spannung an $R_i$' },
        question: { en: 'How much voltage drops inside the battery, across $R_i$?', de: 'Wie viel Spannung fällt in der Batterie ab, an $R_i$?' },
        check: { type: 'value', part: RI, quantity: 'voltage' },
        placeholder: PLACEHOLDER.voltage,
        after: ['loop-signs'],
        cards: ['real-source'],
        hints: [
          { text: { en: 'Compare the two readings of the voltmeter.', de: 'Vergleiche die beiden Anzeigen des Voltmeters.' } },
          { text: { en: 'What the terminals lose under load drops across $R_i$.', de: 'Was die Klemmen unter Last verlieren, fällt an $R_i$ ab.' }, card: 'real-source' },
          { text: { en: '$U_i = U_q - U_{\\mathrm{Kl}}$', de: '$U_i = U_q - U_{\\mathrm{Kl}}$' } },
        ],
        solution: say(
          (v) => `$U_i = ${v.uq} - ${v.ukl}$`,
          (v) => `$U_i = ${v.uq} - ${v.ukl}$`,
        ),
      },
      inner('drop', false),
      {
        id: 'load-resistance',
        kind: 'A10',
        title: { en: 'Load resistance $R_L$', de: 'Lastwiderstand $R_L$' },
        question: { en: `Which resistance does ${en.load} have?`, de: `Welchen Widerstand hat ${de.load}?` },
        check: { type: 'value', part: RL, quantity: 'resistance' },
        placeholder: PLACEHOLDER.resistance,
        after: ['loop-signs'],
        cards: ['ohm'],
        hints: [
          { text: { en: 'Which voltage lies across the load?', de: 'Welche Spannung liegt an der Last?' } },
          { text: { en: 'The terminal voltage, with the current $I$ through it.', de: 'Die Klemmenspannung, und durch sie fließt der Strom $I$.' }, card: 'ohm' },
          { text: { en: '$R_L = \\frac{U_{\\mathrm{Kl}}}{I}$', de: '$R_L = \\frac{U_{\\mathrm{Kl}}}{I}$' } },
        ],
        solution: say(
          (v) => `$R_L = \\frac{${v.ukl}}{${v.i}}$`,
          (v) => `$R_L = \\frac{${v.ukl}}{${v.i}}$`,
        ),
      },
    ];
  if (given === 'short') return [inner('loop-signs', true), current('inner'), terminal];
  return [
    current('loop-signs'),
    terminal,
    {
      id: 'power-load',
      kind: 'A10',
      title: { en: 'Power of the load', de: 'Leistung der Last' },
      question: { en: `Which power does ${en.load} take?`, de: `Welche Leistung nimmt ${de.load} auf?` },
      check: { type: 'value', part: RL, quantity: 'power' },
      placeholder: PLACEHOLDER.power,
      after: ['terminal-voltage'],
      cards: ['power'],
      hints: [
        { text: { en: 'Power is voltage times current.', de: 'Leistung ist Spannung mal Strom.' }, card: 'power' },
        { text: { en: 'Take the voltage across the load, not $U_q$.', de: 'Nimm die Spannung an der Last, nicht $U_q$.' } },
        { text: { en: '$P_L = U_{\\mathrm{Kl}} \\cdot I = R_L \\cdot I^2$', de: '$P_L = U_{\\mathrm{Kl}} \\cdot I = R_L \\cdot I^2$' } },
      ],
      solution: { en: '$P_L = U_{\\mathrm{Kl}} \\cdot I$', de: '$P_L = U_{\\mathrm{Kl}} \\cdot I$' },
    },
  ];
}

/** Weiterdenken: short circuit, a cold battery, a second battery, load matching, efficiency. */
function further(random: Random, given: string, scenario: Scenario, values: Values, say: Say): Station[] {
  const { en, de } = scenario.names;
  const stations: Station[] = [];
  // Where the datasheet gives the short-circuit current, asking for it again says nothing new.
  if (given !== 'short')
    stations.push({
      id: 'short-circuit',
      kind: 'A22',
      title: { en: 'Short circuit', de: 'Kurzschluss' },
      question: {
        en: 'A spanner slips and joins the terminals A and B. Which current flows now?',
        de: 'Ein Schraubenschlüssel rutscht ab und verbindet die Klemmen A und B. Welcher Strom fließt jetzt?',
      },
      check: { type: 'value', part: RI, quantity: 'current', changes: [{ part: RL, set: { r: '0\\Omega' } }] },
      placeholder: PLACEHOLDER.current,
      after: ['model'],
      cards: ['open-short'],
      hints: [
        { text: { en: 'What is left of the circuit when A and B are joined?', de: 'Was bleibt von der Schaltung, wenn A und B verbunden sind?' } },
        { text: { en: 'Only $R_i$ limits the current.', de: 'Nur $R_i$ begrenzt den Strom.' }, card: 'open-short' },
        { text: { en: '$I_k = \\frac{U_q}{R_i}$', de: '$I_k = \\frac{U_q}{R_i}$' } },
      ],
      solution: {
        en: 'Only $R_i$ limits it: $I_k = \\frac{U_q}{R_i}$, many times the current with the load.',
        de: 'Nur $R_i$ begrenzt ihn: $I_k = \\frac{U_q}{R_i}$, ein Vielfaches des Stroms mit Last.',
      },
    });
  stations.push({
    id: 'cold',
    kind: 'A22',
    title: { en: 'In the cold', de: 'In der Kälte' },
    question: {
      en: 'In the cold the battery’s inner resistance doubles. Does each quantity rise, fall or stay?',
      de: 'In der Kälte verdoppelt sich der Innenwiderstand der Batterie. Steigt, sinkt oder bleibt jede Größe?',
    },
    check: {
      type: 'tendency',
      changes: [{ part: RI, set: { r: engine(ohms(2 * values.ri)) } }],
      quantities: random.shuffle([
        { id: 'I', symbol: 'I', part: RL, quantity: 'current' },
        { id: 'Ukl', symbol: 'U_{\\mathrm{Kl}}', part: RL, quantity: 'voltage' },
        { id: 'PL', symbol: 'P_L', part: RL, quantity: 'power' },
      ]),
    },
    after: ['model'],
    cards: ['real-source'],
    hints: [
      { text: { en: 'What does a larger $R_i$ do to the current?', de: 'Was macht ein größeres $R_i$ mit dem Strom?' } },
      { text: { en: 'The resistances in series grow: less current flows.', de: 'Die Widerstände in Reihe wachsen: Es fließt weniger Strom.' }, card: 'real-source' },
      { text: { en: '$U_{\\mathrm{Kl}} = R_L \\cdot I$ and $P_L = R_L \\cdot I^2$ follow the current.', de: '$U_{\\mathrm{Kl}} = R_L \\cdot I$ und $P_L = R_L \\cdot I^2$ folgen dem Strom.' } },
    ],
    solution: {
      en: 'Less current flows, so $U_{\\mathrm{Kl}} = R_L \\cdot I$ and $P_L = R_L \\cdot I^2$ fall with it.',
      de: 'Es fließt weniger Strom, also sinken $U_{\\mathrm{Kl}} = R_L \\cdot I$ und $P_L = R_L \\cdot I^2$ mit ihm.',
    },
  });
  const inSeries = scenario.pair === 'series';
  stations.push({
    id: 'pair',
    kind: 'A22',
    title: { en: 'A second battery', de: 'Eine zweite Batterie' },
    question: inSeries
      ? {
          en: `A second battery of the same kind is connected in series with the first. Which current flows through ${en.loadObject} now?`,
          de: `Eine zweite, gleiche Batterie wird mit der ersten in Reihe geschaltet. Welcher Strom fließt jetzt durch ${de.loadObject}?`,
        }
      : {
          en: `A second battery of the same kind is connected in parallel with the first. Which current flows through ${en.loadObject} now?`,
          de: `Eine zweite, gleiche Batterie wird zur ersten parallel geschaltet. Welcher Strom fließt jetzt durch ${de.loadObject}?`,
        },
    check: {
      type: 'value',
      part: RL,
      quantity: 'current',
      // Two equal batteries act as one: in series twice the voltage and the inner resistance, in parallel half the inner resistance.
      changes: inSeries
        ? [
            { part: UQ, set: { u: engine(volts(2 * values.uq)) } },
            { part: RI, set: { r: engine(ohms(2 * values.ri)) } },
          ]
        : [{ part: RI, set: { r: engine(ohms(values.ri / 2)) } }],
    },
    placeholder: PLACEHOLDER.current,
    after: ['model'],
    cards: ['real-source'],
    hints: inSeries
      ? [
          { text: { en: 'What adds up when two sources are in series?', de: 'Was addiert sich, wenn zwei Quellen in Reihe liegen?' } },
          { text: { en: 'Their source voltages add up, and so do their inner resistances.', de: 'Ihre Quellenspannungen addieren sich, und ihre Innenwiderstände auch.' }, card: 'real-source' },
          { text: { en: '$I = \\frac{2 U_q}{2 R_i + R_L}$', de: '$I = \\frac{2 U_q}{2 R_i + R_L}$' } },
        ]
      : [
          { text: { en: 'Two equal sources in parallel: what stays, what changes?', de: 'Zwei gleiche Quellen parallel: Was bleibt, was ändert sich?' } },
          {
            text: { en: 'The voltage stays $U_q$; the inner resistances lie in parallel, together $\\frac{R_i}{2}$.', de: 'Die Spannung bleibt $U_q$; die Innenwiderstände liegen parallel, zusammen $\\frac{R_i}{2}$.' },
            card: 'real-source',
          },
          { text: { en: '$I = \\frac{U_q}{R_i / 2 + R_L}$', de: '$I = \\frac{U_q}{R_i / 2 + R_L}$' } },
        ],
    solution: inSeries
      ? say(
          (v) => `Twice the voltage behind twice the inner resistance: $I = \\frac{2 \\cdot ${v.uq}}{2 \\cdot ${v.ri} + ${v.rl}}$.`,
          (v) => `Doppelte Spannung hinter doppeltem Innenwiderstand: $I = \\frac{2 \\cdot ${v.uq}}{2 \\cdot ${v.ri} + ${v.rl}}$.`,
        )
      : say(
          (v) => `The same voltage behind half the inner resistance: $I = \\frac{${v.uq}}{${v.ri} / 2 + ${v.rl}}$; a little more than before.`,
          (v) => `Dieselbe Spannung hinter halbem Innenwiderstand: $I = \\frac{${v.uq}}{${v.ri} / 2 + ${v.rl}}$; etwas mehr als vorher.`,
        ),
  });
  stations.push({
    id: 'matching',
    kind: 'A6',
    title: { en: 'The most power', de: 'Die größte Leistung' },
    question: {
      en: 'With which load resistance $R_L$ would the battery give the most power to its load?',
      de: 'Bei welchem Lastwiderstand $R_L$ gibt die Batterie die größte Leistung an die Last ab?',
    },
    check: {
      type: 'choice',
      options: random.shuffle([
        { id: 'matched', text: { en: '$R_L = R_i$', de: '$R_L = R_i$' }, right: true },
        {
          id: 'small',
          text: { en: '$R_L$ as small as possible', de: '$R_L$ so klein wie möglich' },
          why: {
            en: 'At $R_L = 0$ the most current flows, but no voltage is left across the load: $P_L = 0$.',
            de: 'Bei $R_L = 0$ fließt der größte Strom, aber an der Last liegt keine Spannung mehr: $P_L = 0$.',
          },
        },
        {
          id: 'large',
          text: { en: '$R_L$ as large as possible', de: '$R_L$ so groß wie möglich' },
          why: {
            en: 'A very large $R_L$ gets almost all of $U_q$, but hardly any current: $P_L$ goes to zero.',
            de: 'Ein sehr großes $R_L$ bekommt fast die ganze $U_q$, aber kaum Strom: $P_L$ geht gegen null.',
          },
        },
        {
          id: 'same',
          text: { en: 'It makes no difference.', de: 'Das ist egal.' },
          why: {
            en: '$P_L = R_L \\cdot I^2$ depends on $R_L$ both itself and through the current.',
            de: '$P_L = R_L \\cdot I^2$ hängt von $R_L$ ab, direkt und über den Strom.',
          },
        },
      ]),
    },
    cards: ['power'],
    hints: [
      { text: { en: 'What is $P_L$ at the two extremes, $R_L = 0$ and $R_L$ very large?', de: 'Wie groß ist $P_L$ an den beiden Enden, $R_L = 0$ und $R_L$ sehr groß?' } },
      { text: { en: 'Both give zero; the most lies in between.', de: 'Beide ergeben null; das Größte liegt dazwischen.' }, card: 'power' },
      { text: { en: 'The maximum lies where $R_L$ equals the inner resistance: load matching.', de: 'Das Maximum liegt dort, wo $R_L$ gleich dem Innenwiderstand ist: Leistungsanpassung.' } },
    ],
    solution: {
      en: 'At $R_L = R_i$ (load matching); then half of the power stays in the battery as heat.',
      de: 'Bei $R_L = R_i$ (Leistungsanpassung); dann bleibt die Hälfte der Leistung als Wärme in der Batterie.',
    },
  });
  const plain = (x: number) => String(significant(x, 10));
  stations.push({
    id: 'efficiency',
    kind: 'A22',
    title: { en: 'Efficiency', de: 'Wirkungsgrad' },
    question: {
      en: `Which share of the power the battery converts reaches ${en.toLoad}? Give the efficiency $\\eta$ in percent.`,
      de: `Welcher Anteil der Leistung, die die Batterie umsetzt, kommt ${de.toLoad} an? Gib den Wirkungsgrad $\\eta$ in Prozent an.`,
    },
    check: { type: 'value', expected: `\\frac{${plain(values.rl)}}{${plain(values.ri)}+${plain(values.rl)}}\\cdot 100\\,\\%` },
    placeholder: '50%',
    after: ['model'],
    cards: ['power'],
    hints: [
      { text: { en: 'Which power does the battery convert, which does the load take?', de: 'Welche Leistung setzt die Batterie um, welche nimmt die Last auf?' } },
      { text: { en: '$P_q = U_q \\cdot I$ and $P_L = U_{\\mathrm{Kl}} \\cdot I$.', de: '$P_q = U_q \\cdot I$ und $P_L = U_{\\mathrm{Kl}} \\cdot I$.' }, card: 'power' },
      { text: { en: '$\\eta = \\frac{P_L}{P_q} = \\frac{U_{\\mathrm{Kl}}}{U_q} = \\frac{R_L}{R_i + R_L}$', de: '$\\eta = \\frac{P_L}{P_q} = \\frac{U_{\\mathrm{Kl}}}{U_q} = \\frac{R_L}{R_i + R_L}$' } },
    ],
    solution: say(
      (v) => `$\\eta = \\frac{R_L}{R_i + R_L} = \\frac{${v.rl}}{${v.ri} + ${v.rl}}$`,
      (v) => `$\\eta = \\frac{R_L}{R_i + R_L} = \\frac{${v.rl}}{${v.ri} + ${v.rl}}$`,
    ),
  });
  return stations;
}

export function makeRealSource(random: Random, given: string): Worksheet {
  const scenario = random.pick(SCENARIOS);
  const values = drawValues(random, scenario, given);
  const say = writer({ uq: volts(values.uq), ri: ohms(values.ri), rl: ohms(values.rl), i: amperes(values.i), ukl: volts(values.ukl), ik: amperes(values.ik) });
  const { en, de } = scenario.names;
  const circuit = circuitOf(values);
  const battery = circuit.frames.find((f) => f.id === 'battery')!;
  const load = circuit.frames.find((f) => f.id === 'load')!;
  const [laid] = frameLayouts([{ ...battery, label: '' }], circuit.elements, KIT);

  return {
    id: 'real-source',
    family: 'B6',
    title: { en: 'Real voltage source', de: 'Reale Spannungsquelle' },
    intro: INTRO,
    scenario: scenarioText(scenario, given, say),
    tasks: [
      { en: `Sketch an equivalent circuit of ${en.object}.`, de: `Skizzieren Sie ein Ersatzschaltbild für ${de.object}.` },
      { en: 'Draw the reference arrows and set up the loop rule.', de: 'Zeichnen Sie die Zählpfeile ein, und stellen Sie die Maschenregel auf.' },
      given === 'source'
        ? {
            en: `Calculate the current, the terminal voltage and the power that ${en.load} takes.`,
            de: `Berechnen Sie den Strom, die Klemmenspannung und die Leistung, die ${de.load} aufnimmt.`,
          }
        : given === 'terminal'
          ? {
              en: `Calculate the inner resistance of ${en.object} and the resistance of ${en.load}.`,
              de: `Berechnen Sie den Innenwiderstand der Quelle und den Lastwiderstand.`,
            }
          : {
              en: `Calculate the inner resistance, then the current and the terminal voltage with ${en.load} connected.`,
              de: `Berechnen Sie den Innenwiderstand, dann Strom und Klemmenspannung, wenn ${de.load} angeschlossen ist.`,
            },
    ],
    // The battery's parts come with the model chosen in station 2; until then its frame is a "?".
    circuit: circuit.elements.filter((e) => !battery.members.includes(e.id)),
    frames: [
      { id: 'battery', label: scenario.source, members: [], terminals: [], closed: true, box: laid.rect },
      { ...(load as LaidFrame), label: scenario.load },
    ],
    frameCards: { battery: 'real-source', load: 'ohm' },
    caption: CAPTION,
    parts: [
      {
        title: { en: 'a) Equivalent circuit', de: 'a) Ersatzschaltbild' },
        stations: [
          givenStation(given, say),
          {
            id: 'model',
            kind: 'A1',
            title: { en: 'What is inside the battery?', de: 'Was steckt in der Batterie?' },
            question: {
              en: `The frame “${scenario.source.en}” is still empty. Which model fits ${en.object} as the task describes it?`,
              de: `Der Rahmen „${scenario.source.de}“ ist noch leer. Welches Modell passt zum Aufgabentext?`,
            },
            check: { type: 'model', frame: 'battery', options: models(random, circuit, battery, values) },
            caption: { en: 'Choose in station 2 what goes into the frame “?”.', de: 'Wähle in Station 2, was in den Rahmen „?“ gehört.' },
            cards: ['real-source'],
            hints: [
              { text: { en: 'What happens to the voltage at the terminals when current flows?', de: 'Was passiert mit der Spannung an den Klemmen, wenn Strom fließt?' } },
              {
                text: { en: 'It falls a little: something inside the battery takes part of the voltage.', de: 'Sie sinkt ein wenig: Etwas in der Batterie nimmt einen Teil der Spannung.' },
                card: 'real-source',
              },
              {
                text: {
                  en: 'A source voltage with a resistor in series: the resistor takes $R_i \\cdot I$, more the more current flows.',
                  de: 'Eine Quellenspannung mit einem Widerstand in Reihe: Der Widerstand nimmt $R_i \\cdot I$, umso mehr, je mehr Strom fließt.',
                },
              },
            ],
            solution: { en: 'A source voltage $ with the inner resistance $ in series.', de: 'Eine Quellenspannung $ mit dem Innenwiderstand $ in Reihe.' },
          },
          whyDrop(random, scenario),
        ],
      },
      { title: { en: 'b) Arrows and the loop rule', de: 'b) Zählpfeile und Maschenregel' }, stations: arrowsAndLoop(scenario) },
      { title: { en: 'c) Calculation', de: 'c) Berechnung' }, stations: [...calculations(given, scenario, say), ownStation(['model'])] },
    ],
    further: further(random, given, scenario, values, say),
    cards: CARDS,
  };
}

export const REAL_SOURCE: WorksheetGenerator = {
  id: 'real-source',
  family: 'B6',
  title: { en: 'Real voltage source', de: 'Reale Spannungsquelle' },
  given: GIVEN,
  make: makeRealSource,
};
