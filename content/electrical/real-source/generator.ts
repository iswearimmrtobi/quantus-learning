import { frameLayouts } from '@quantus/schematic/frames';
import { modelChoice, valueStation, worked } from '@sdk/builders';
import { FRAME_KIT, loop, part, series, wireFor, type Circuit, type LaidFrame } from '@sdk/circuit';
import type { Random } from '@sdk/random';
import { drawn, label } from '@sdk/scenarios';
import { amperes, drawUntil, engine, isNice, ohms, significant, volts } from '@sdk/values';
import { capital, writer, type Both, type Language, type Say } from '@sdk/text';
import { defineGenerator } from '@sdk/model';
import type { InfoCard, ModelOption, Named, Station, Variant, Sheet, WorkingStep } from '@sdk/model';
import { ARROWS_CARD, LOOP_CARD, OHM, QUANTITIES } from '../cards';
import { askedStation, CAPTION, givenStation, INTRO, ownStation, type Given } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * B6 Real sources (the example worksheet): a battery as a source voltage U_q behind an inner
 * resistance R_i, feeding a load R_L. Scenarios from a motorhome to an e-bike; the task gives the
 * battery's values, or what a voltmeter shows with and without the load, or its datasheet.
 */

/**
 * How the text names the battery and the load, with their article: the battery as subject and as
 * object, what a voltmeter is put to; the load as subject and object, and where power arrives
 * (“beim Kühlschrank”).
 */
function namesOf({ source, load }: Scenario): Record<Language, { source: string; object: string; at: string; load: string; loadObject: string; toLoad: string }> {
  return {
    en: { source: source.en, object: source.en, at: `at ${source.en}`, load: load.en, loadObject: load.en, toLoad: load.en },
    de: { source: source.de.nominative, object: source.de.accusative, at: source.de.at, load: load.de.nominative, loadObject: load.de.accusative, toLoad: load.de.at.replace(/^am /, 'beim ').replace(/^an /, 'bei ') },
  };
}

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
export interface Values {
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
export function drawValues(random: Random, scenario: Scenario, given: string): Values {
  return drawUntil(
    () => {
      const uq = random.pick(scenario.voltages);
      const ri = drawn(random, scenario.innerResistance);
      const i = drawn(random, scenario.current);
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

/** A battery of 12 V with 50 mΩ inside, feeding 2 Ω, for the cards. */
const EXAMPLE = circuitOf({ uq: 12, ri: 0.05, rl: 2, i: 0, ukl: 0, ik: 0 }).elements;

/** Its own info cards: the real source, open circuit and short circuit, power and efficiency. */
export const SOURCE_CARDS: InfoCard[] = [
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
    symbols: [
      { symbol: 'U_q', name: { en: 'source voltage', de: 'Quellenspannung' }, unit: '\\mathrm{V}' },
      { symbol: 'R_i', name: { en: 'inner resistance', de: 'Innenwiderstand' }, unit: '\\Omega' },
      { symbol: 'U_{\\mathrm{Kl}}', name: { en: 'terminal voltage', de: 'Klemmenspannung' }, unit: '\\mathrm{V}' },
      { symbol: 'R_L', name: { en: 'load', de: 'Last' }, unit: '\\Omega' },
    ],
    example: {
      en: 'A $12\\,\\mathrm{V}$ battery with $R_i = 50\\,\\mathrm{m\\Omega}$ on $2\\,\\Omega$: $I = \\frac{12\\,\\mathrm{V}}{2.05\\,\\Omega} \\approx 5.85\\,\\mathrm{A}$, and $U_{\\mathrm{Kl}} \\approx 11.71\\,\\mathrm{V}$.',
      de: 'Eine Batterie mit $12\\,\\mathrm{V}$ und $R_i = 50\\,\\mathrm{m\\Omega}$ an $2\\,\\Omega$: $I = \\frac{12\\,\\mathrm{V}}{2{,}05\\,\\Omega} \\approx 5{,}85\\,\\mathrm{A}$, und $U_{\\mathrm{Kl}} \\approx 11{,}71\\,\\mathrm{V}$.',
    },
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
        en: 'Short circuit: the terminals are joined, $R_L = 0$. All of $U_q$ is across $R_i$, and the short-circuit current $I_k$ flows: the largest current the battery can deliver, and dangerous for it.',
        de: 'Kurzschluss: Die Klemmen sind verbunden, $R_L = 0$. Die ganze $U_q$ liegt an $R_i$, und der Kurzschlussstrom $I_k$ fließt: der größte Strom, den die Batterie liefern kann, und gefährlich für sie.',
      },
      {
        en: 'Two measurements give the inner resistance: from the open-circuit voltage and the short-circuit current, or from the voltage without and with a load.',
        de: 'Zwei Messungen ergeben den Innenwiderstand: aus Leerlaufspannung und Kurzschlussstrom, oder aus der Spannung ohne und mit Last.',
      },
    ],
    formula: 'I_k = \\frac{U_q}{R_i} \\qquad R_i = \\frac{U_q}{I_k} = \\frac{U_0 - U_{\\mathrm{Kl}}}{I}',
    symbols: [
      { symbol: 'U_0', name: { en: 'open-circuit voltage', de: 'Leerlaufspannung' }, unit: '\\mathrm{V}' },
      { symbol: 'I_k', name: { en: 'short-circuit current', de: 'Kurzschlussstrom' }, unit: '\\mathrm{A}' },
    ],
    example: {
      en: 'Without a load $12.6\\,\\mathrm{V}$, with $5\\,\\mathrm{A}$ still $12.1\\,\\mathrm{V}$: $R_i = \\frac{0.5\\,\\mathrm{V}}{5\\,\\mathrm{A}} = 100\\,\\mathrm{m\\Omega}$, and $I_k = \\frac{12.6\\,\\mathrm{V}}{100\\,\\mathrm{m\\Omega}} = 126\\,\\mathrm{A}$.',
      de: 'Ohne Last $12{,}6\\,\\mathrm{V}$, mit $5\\,\\mathrm{A}$ noch $12{,}1\\,\\mathrm{V}$: $R_i = \\frac{0{,}5\\,\\mathrm{V}}{5\\,\\mathrm{A}} = 100\\,\\mathrm{m\\Omega}$, und $I_k = \\frac{12{,}6\\,\\mathrm{V}}{100\\,\\mathrm{m\\Omega}} = 126\\,\\mathrm{A}$.',
    },
  },
  {
    id: 'efficiency',
    title: { en: 'Power and efficiency', de: 'Leistung und Wirkungsgrad' },
    body: [
      {
        en: 'The battery converts $P_q = U_q \\cdot I$; the load absorbs $P_L = U_{\\mathrm{Kl}} \\cdot I = R_L \\cdot I^2$. The rest heats the battery. The efficiency is the share that reaches the load.',
        de: 'Die Batterie setzt $P_q = U_q \\cdot I$ um; die Last nimmt $P_L = U_{\\mathrm{Kl}} \\cdot I = R_L \\cdot I^2$ auf. Der Rest erwärmt die Batterie. Der Wirkungsgrad ist der Anteil, der bei der Last ankommt.',
      },
      {
        en: 'The load absorbs the most power when $R_L = R_i$ (load matching). Then only half the power reaches it: $\\eta = 50\\,\%$. Batteries are run far from that, with $R_L \\gg R_i$.',
        de: 'Die Last nimmt die größte Leistung auf, wenn $R_L = R_i$ (Leistungsanpassung). Dann kommt nur die Hälfte bei ihr an: $\\eta = 50\\,\%$. Batterien betreibt man weit davon entfernt, mit $R_L \\gg R_i$.',
      },
    ],
    formula: '\\eta = \\frac{P_L}{P_q} = \\frac{U_{\\mathrm{Kl}}}{U_q} = \\frac{R_L}{R_i + R_L}',
  },
];

/** The info cards of its sheet: its own, then the loop, arrows, Ohm's law and the quantities. */
export const CARDS: InfoCard[] = [...SOURCE_CARDS, LOOP_CARD, ARROWS_CARD, OHM, QUANTITIES];

/** What happens, and what the task gives as it would be on paper. */
function scenarioText(scenario: Scenario, given: string, say: Say<'uq' | 'ri' | 'rl' | 'i' | 'ukl' | 'ik'>) {
  const { en, de } = namesOf(scenario);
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

/**
 * A1: the battery's model and three that do not fit, each put where the frame stands: the
 * source voltage alone (the inner resistance a wire), a current source, the inner resistance alone.
 */
function models(random: Random, circuit: Circuit, battery: LaidFrame, values: Values): ModelOption[] {
  const inside = circuit.elements.filter((e) => battery.members.includes(e.id));
  const [uq, ri] = [inside.find((e) => e.id === UQ)!, inside.find((e) => e.id === RI)!];
  // The battery stands in the figure; its picture lies across, so it is not drawn too narrow.
  return modelChoice(random, inside, battery.terminals, [
    {
      id: 'real',
      label: { en: 'Source voltage $\\sym{Uq}$ with the inner resistance $\\sym{Ri}$ in series', de: 'Quellenspannung $\\sym{Uq}$ mit dem Innenwiderstand $\\sym{Ri}$ in Reihe' },
      right: true,
    },
    {
      id: 'ideal',
      label: { en: 'Ideal voltage source $\\sym{Uq}$', de: 'Ideale Spannungsquelle $\\sym{Uq}$' },
      swaps: [[ri, wireFor(ri, 'Wi')]],
      why: {
        en: 'An ideal source would keep its voltage whatever the current. A real battery’s terminal voltage falls when current flows.',
        de: 'Eine ideale Quelle hielte ihre Spannung bei jedem Strom. Bei einer realen Batterie sinkt die Klemmenspannung, wenn Strom fließt.',
      },
    },
    {
      id: 'current',
      label: { en: 'Ideal current source', de: 'Ideale Stromquelle' },
      swaps: [
        [uq, { ...uq, id: 'Iq', kind: 'currentSource', u: undefined, i: engine(amperes(values.i)) }],
        [ri, wireFor(ri, 'Wi')],
      ],
      why: {
        en: 'A battery holds roughly its voltage, not its current: a smaller load draws more current from it.',
        de: 'Eine Batterie hält ungefähr ihre Spannung, nicht ihren Strom: Eine kleinere Last zieht mehr Strom aus ihr.',
      },
    },
    {
      id: 'resistor',
      label: { en: 'The inner resistance $\\sym{Ri}$ alone', de: 'Der Innenwiderstand $\\sym{Ri}$ allein' },
      swaps: [[uq, wireFor(uq, 'Wq')]],
      why: {
        en: 'A resistor alone drives no current; the battery needs a source voltage.',
        de: 'Ein Widerstand allein treibt keinen Strom; die Batterie braucht eine Quellenspannung.',
      },
    },
  ], 3);
}

/** A6: why the terminal voltage falls under load. */
function whyDrop(random: Random, scenario: Scenario): Station {
  const { en, de } = namesOf(scenario);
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
          text: { en: 'The source voltage $\\sym{Uq}$ falls as soon as current flows.', de: 'Die Quellenspannung $\\sym{Uq}$ sinkt, sobald Strom fließt.' },
          why: {
            en: 'In the model $\\sym{Uq}$ stays the same; only the drop across $\\sym{Ri}$ grows with the current.',
            de: 'Im Modell bleibt $\\sym{Uq}$ gleich; nur der Spannungsabfall an $\\sym{Ri}$ wächst mit dem Strom.',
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
            en: 'A full battery also shows less under load: it is the drop across $\\sym{Ri}$, and it is back when the load is off.',
            de: 'Auch eine volle Batterie zeigt unter Last weniger: Es ist der Spannungsabfall an $\\sym{Ri}$, und er verschwindet, wenn die Last aus ist.',
          },
        },
      ]),
    },
    after: ['model'],
    cards: ['real-source'],
    hints: [
      { text: { en: 'Through which parts does the current flow on its way round?', de: 'Durch welche Bauteile fließt der Strom auf seinem Weg?' } },
      { text: { en: 'Also through $\\sym{Ri}$, inside the battery.', de: 'Auch durch $\\sym{Ri}$, in der Batterie.' }, card: 'real-source' },
      { text: { en: '$\\sym{Ukl} = \\sym{Uq} - \\sym{Ri} \\cdot \\sym{I}$: the more current, the larger the drop.', de: '$\\sym{Ukl} = \\sym{Uq} - \\sym{Ri} \\cdot \\sym{I}$: Je mehr Strom, desto größer der Spannungsabfall.' } },
    ],
    solution: {
      en: 'The current also flows through $\\sym{Ri}$; the voltage $\\sym{Ri} \\cdot \\sym{I}$ drops inside the battery and is missing at the terminals.',
      de: 'Der Strom fließt auch durch $\\sym{Ri}$; die Spannung $\\sym{Ri} \\cdot \\sym{I}$ fällt in der Batterie ab und fehlt an den Klemmen.',
    },
  };
}

/** A5: each value from the text to its quantity; which values depends on what is given. */
/** The quantities offered on Gegeben: the battery's, the load's and the currents. */
const SYMBOLS: Named[] = [
  { id: 'Uq', symbol: 'U_q', names: ['U_q', 'U_0'] },
  { id: 'Ri', symbol: 'R_i', names: ['R_i'] },
  { id: 'RL', symbol: 'R_L', names: ['R_L', 'R_a'] },
  { id: 'I', symbol: 'I', names: ['I'] },
  { id: 'Ukl', symbol: 'U_{\\mathrm{Kl}}', names: ['U_{\\mathrm{Kl}}', 'U_K'] },
  { id: 'Ik', symbol: 'I_k', names: ['I_k'] },
];

function given_(given: string, say: Say<'uq' | 'ri' | 'rl' | 'i' | 'ukl' | 'ik'>): Station {
  const symbol = (id: string) => SYMBOLS.find((s) => s.id === id)!;
  const items: Given[] =
    given === 'terminal'
      ? [
          { ...symbol('Uq'), value: say.value('uq'), note: { en: 'without a load', de: 'ohne Last' } },
          { ...symbol('Ukl'), value: say.value('ukl'), note: { en: 'with the load running', de: 'mit laufender Last' } },
          { ...symbol('I'), value: say.value('i') },
        ]
      : given === 'short'
        ? [
            { ...symbol('Uq'), value: say.value('uq'), note: { en: 'open-circuit voltage', de: 'Leerlaufspannung' } },
            { ...symbol('Ik'), value: say.value('ik'), note: { en: 'short-circuit current', de: 'Kurzschlussstrom' } },
            { ...symbol('RL'), value: say.value('rl'), note: { en: 'of the load', de: 'der Last' } },
          ]
        : [
            { ...symbol('Uq'), value: say.value('uq'), note: { en: 'open-circuit voltage', de: 'Leerlaufspannung' } },
            { ...symbol('Ri'), value: say.value('ri'), note: { en: 'inner resistance', de: 'Innenwiderstand' } },
            { ...symbol('RL'), value: say.value('rl'), note: { en: 'of the load', de: 'der Last' } },
          ];
  return givenStation(items, 'real-source', {
    symbols: SYMBOLS,
    hints: [
      { en: 'Look at the unit of each value, and at the words around it in the text.', de: 'Sieh dir die Einheit jedes Werts an, und die Worte um ihn herum im Text.' },
      {
        text: {
          en: 'Without a load no current flows through $\\sym{Ri}$: a voltmeter then shows $\\sym{Uq}$ itself. With the load it shows the terminal voltage $\\sym{Ukl}$.',
          de: 'Ohne Last fließt kein Strom durch $\\sym{Ri}$: Ein Voltmeter zeigt dann $\\sym{Uq}$ selbst. Mit Last zeigt es die Klemmenspannung $\\sym{Ukl}$.',
        },
        card: 'real-source',
      },
      {
        text: {
          en: 'The short-circuit current $\\sym{Ik}$ flows only when the terminals are joined; with the load the current $\\sym{I}$ flows.',
          de: 'Der Kurzschlussstrom $\\sym{Ik}$ fließt nur, wenn die Klemmen verbunden sind; mit Last fließt der Strom $\\sym{I}$.',
        },
        card: 'open-short',
      },
    ],
  });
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
        en: `Give the current a current arrow and every part a voltage arrow, in the consumer system (Verbraucherzählpfeilsystem); draw the terminal voltage $\\sym{Ukl} = U_{\\mathrm{AB}}$ from one terminal of the frame “${label(scenario.source).en}” to the other. Choose the tool above the figure and drag the way the arrow points; drawn again the other way it turns, a click takes it away.`,
        de: `Gib dem Strom einen Strompfeil und jedem Bauteil einen Spannungspfeil, im Verbraucherzählpfeilsystem; zeichne die Klemmenspannung $\\sym{Ukl} = U_{\\mathrm{AB}}$ von einer Klemme des Rahmens „${label(scenario.source).de}“ zur anderen. Wähle das Werkzeug über dem Bild und zieh in Pfeilrichtung; andersherum gezogen dreht sich der Pfeil um, ein Klick nimmt ihn weg.`,
      },
      check: { type: 'arrows', currents: true, voltages: true, system: 'consumer', spans: ['U_{\\mathrm{AB}}'] },
      cards: ['arrows'],
      onFigure: true,
      after: ['model'],
      caption: { en: 'Drag along the parts to draw arrows.', de: 'Zieh entlang der Bauteile, um Pfeile zu zeichnen.' },
      hints: [
        { text: { en: 'How many currents does a circuit without junctions have?', de: 'Wie viele Ströme hat ein Stromkreis ohne Knoten?' } },
        {
          text: {
            en: 'One: it flows through $\\sym{Uq}$, $\\sym{Ri}$ and the load alike, so one current arrow is enough. Its direction may be either; the sign of the result shows the real one.',
            de: 'Einen: Er fließt durch $\\sym{Uq}$, $\\sym{Ri}$ und die Last gleichermaßen, also genügt ein Strompfeil. Seine Richtung ist frei; das Vorzeichen des Ergebnisses zeigt die wirkliche.',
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
        en: 'At $\\sym{Ri}$ and the load the voltage arrow points with the current arrow, at $\\sym{Uq}$ against it.',
        de: 'An $\\sym{Ri}$ und an der Last zeigt der Spannungspfeil mit dem Strompfeil, an $\\sym{Uq}$ gegen ihn.',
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
            en: 'Solved for the terminal voltage it reads $\\sym{Ukl} = \\sym{Uq} - U_{Ri}$: what drops across $\\sym{Ri}$ is missing at the terminals.',
            de: 'Nach der Klemmenspannung aufgelöst heißt sie $\\sym{Ukl} = \\sym{Uq} - U_{Ri}$: Was an $\\sym{Ri}$ abfällt, fehlt an den Klemmen.',
          },
          card: 'real-source',
        },
      ],
      solution: { en: 'In your arrows the rule reads:', de: 'In deinen Pfeilen lautet die Regel:' },
    },
  ];
}

/** A28: what the task's calculation asks for, as the variant has it. */
const ASKED: Record<string, Named[]> = {
  source: [
    { id: 'I', symbol: 'I', names: ['I'] },
    { id: 'Ukl', symbol: 'U_{\\mathrm{Kl}}', names: ['U_{\\mathrm{Kl}}', 'U_K'] },
    { id: 'PL', symbol: 'P_L', names: ['P_L', 'P_a'] },
  ],
  terminal: [
    { id: 'Ri', symbol: 'R_i', names: ['R_i'] },
    { id: 'RL', symbol: 'R_L', names: ['R_L', 'R_a'] },
  ],
  short: [
    { id: 'Ri', symbol: 'R_i', names: ['R_i'] },
    { id: 'I', symbol: 'I', names: ['I'] },
    { id: 'Ukl', symbol: 'U_{\\mathrm{Kl}}', names: ['U_{\\mathrm{Kl}}', 'U_K'] },
  ],
};

/** The calculations come after what is asked is named (A28, from level 2). */
/**
 * The working of the real source: the inner resistance and the load as the variant gives them or
 * works them out, the current, the terminal voltage, the load's power; short circuit, a second
 * battery and the efficiency.
 */
export function realWorking(v: Values, given: string) {
  const names = { Uq: 'U_q', Ri: 'R_i', RL: 'R_L', I: 'I', Ukl: 'U_{\\mathrm{Kl}}', Ik: 'I_k', PL: 'P_L', Ui: 'U_i', In: "I'", eta: '\\eta' };
  const line = (quantity: string, formula: string, values: Parameters<typeof worked>[2] = {}): WorkingStep => worked(quantity, formula, values, { names });
  const [uq, ri, rl, i, ukl, ik] = [volts(v.uq), ohms(v.ri), ohms(v.rl), amperes(v.i), volts(v.ukl), amperes(v.ik)];
  const terminal = given === 'terminal';
  const inner: WorkingStep[] =
    given === 'short' ? [line('Ri', '\\frac{\\sym{Uq}}{\\sym{Ik}}', { Uq: uq, Ik: ik })] : terminal ? [line('Ri', '\\frac{\\sym{Uq} - \\sym{Ukl}}{\\sym{I}}', { Uq: uq, Ukl: ukl, I: i })] : [];
  const riValue = inner.length ? {} : { Ri: ri };
  const load: WorkingStep[] = terminal ? [line('RL', '\\frac{\\sym{Ukl}}{\\sym{I}}', { Ukl: ukl, I: i })] : [];
  const rlValue = terminal ? {} : { RL: rl };
  const current: WorkingStep[] = [...inner, line('I', '\\frac{\\sym{Uq}}{\\sym{Ri} + \\sym{RL}}', { Uq: uq, ...riValue, ...rlValue })];
  const atTerminals = [...current, line('Ukl', '\\sym{RL} \\cdot \\sym{I}', rlValue)];
  const twice = (k: string) => `2 \\cdot \\sym{${k}}`;
  return {
    current,
    terminal: atTerminals,
    inner,
    drop: [line('Ui', '\\sym{Uq} - \\sym{Ukl}', { Uq: uq, Ukl: ukl })],
    load,
    power: [...atTerminals, line('PL', '\\sym{Ukl} \\cdot \\sym{I}')],
    short: [...inner, line('Ik', '\\frac{\\sym{Uq}}{\\sym{Ri}}', { Uq: uq, ...riValue })],
    pair: (inSeries: boolean): WorkingStep[] => [
      ...inner,
      ...load,
      inSeries
        ? line('In', `\\frac{${twice('Uq')}}{${twice('Ri')} + \\sym{RL}}`, { Uq: uq, ...riValue, ...rlValue })
        : line('In', '\\frac{\\sym{Uq}}{\\frac{\\sym{Ri}}{2} + \\sym{RL}}', { Uq: uq, ...riValue, ...rlValue }),
    ],
    efficiency: [...inner, ...load, worked('eta', '\\frac{\\sym{RL}}{\\sym{Ri} + \\sym{RL}}', { ...riValue, ...rlValue }, { names, unit: '%' })],
  };
}

const afterAsked = ([first, ...rest]: Station[]): Station[] => [{ ...first, after: [...(first.after ?? []), 'asked'] }, ...rest];

/** The stations of part b), as the variant asks: from the model to the load, or back from the measurements. */
function calculations(given: string, scenario: Scenario, say: Say<'uq' | 'ri' | 'rl' | 'i' | 'ukl' | 'ik'>, values: Values): Station[] {
  const { en, de } = namesOf(scenario);
  const working = realWorking(values, given);
  const current = (after: string): Station => (valueStation({
    id: 'current',
    title: { en: 'Current $\\sym{I}$', de: 'Strom $\\sym{I}$' },
    question: { en: `What current flows through ${en.loadObject}?`, de: `Welcher Strom fließt durch ${de.loadObject}?` },
    check: { part: RL, quantity: 'current' },
    onFigure: true,
    after: [after],
    cards: ['real-source'],
    caption: { en: 'Follow the current from the battery through the load and back.', de: 'Folge dem Strom von der Batterie durch die Last und zurück.' },
    hints: [
      { en: 'Which resistances does the current pass on its way round?', de: 'Durch welche Widerstände muss der Strom auf seinem Weg?' },
      { text: { en: '$\\sym{Ri}$ and $\\sym{RL}$ lie in series: their resistances add up.', de: '$\\sym{Ri}$ und $\\sym{RL}$ liegen in Reihe: Ihre Widerstände addieren sich.' }, card: 'real-source' },
      { en: '$\\sym{I} = \\frac{\\sym{Uq}}{\\sym{Ri} + \\sym{RL}}$', de: '$\\sym{I} = \\frac{\\sym{Uq}}{\\sym{Ri} + \\sym{RL}}$' },
    ],
    solution: say(
      (v) => `$\\sym{I} = \\frac{${v.uq}}{${v.ri} + ${v.rl}}$`,
      (v) => `$\\sym{I} = \\frac{${v.uq}}{${v.ri} + ${v.rl}}$`,
    ),
    working: working.current,
  }));
  const terminal = valueStation({
    id: 'terminal-voltage',
    title: { en: 'Terminal voltage $\\sym{Ukl}$', de: 'Klemmenspannung $\\sym{Ukl}$' },
    question: { en: 'What voltage is there between the terminals A and B?', de: 'Welche Spannung liegt zwischen den Klemmen A und B?' },
    check: { part: RL, quantity: 'voltage' },
    after: ['current'],
    cards: ['real-source'],
    hints: [
      { en: 'The terminal voltage is what is left of $\\sym{Uq}$ behind $\\sym{Ri}$.', de: 'Die Klemmenspannung ist, was von $\\sym{Uq}$ hinter $\\sym{Ri}$ übrig bleibt.' },
      { text: { en: 'It is also the voltage across the load.', de: 'Sie liegt auch an der Last.' }, card: 'real-source' },
      { en: '$\\sym{Ukl} = \\sym{Uq} - \\sym{Ri} \\cdot \\sym{I} = \\sym{RL} \\cdot \\sym{I}$', de: '$\\sym{Ukl} = \\sym{Uq} - \\sym{Ri} \\cdot \\sym{I} = \\sym{RL} \\cdot \\sym{I}$' },
    ],
    solution: say(
      (v) => `$\\sym{Ukl} = ${v.uq} - ${v.ri} \\cdot \\sym{I}$, or $\\sym{RL} \\cdot \\sym{I}$.`,
      (v) => `$\\sym{Ukl} = ${v.uq} - ${v.ri} \\cdot \\sym{I}$, oder $\\sym{RL} \\cdot \\sym{I}$.`,
    ),
    working: working.terminal,
  });
  const inner = (after: string, fromShort: boolean): Station => (valueStation({
    id: 'inner',
    title: { en: 'Inner resistance $\\sym{Ri}$', de: 'Innenwiderstand $\\sym{Ri}$' },
    question: { en: `What inner resistance does ${en.object} have?`, de: 'Welchen Innenwiderstand hat die Quelle?' },
    check: { part: RI, quantity: 'resistance' },
    after: [after],
    cards: [fromShort ? 'open-short' : 'ohm'],
    hints: fromShort
      ? [
          { text: { en: 'What limits the current when the terminals are joined?', de: 'Was begrenzt den Strom, wenn die Klemmen verbunden sind?' } },
          { text: { en: 'Only $\\sym{Ri}$; all of $\\sym{Uq}$ is across it.', de: 'Nur $\\sym{Ri}$; die ganze $\\sym{Uq}$ liegt an ihm.' }, card: 'open-short' },
          { text: { en: '$\\sym{Ri} = \\frac{\\sym{Uq}}{\\sym{Ik}}$', de: '$\\sym{Ri} = \\frac{\\sym{Uq}}{\\sym{Ik}}$' } },
        ]
      : [
          { text: { en: 'You know the voltage across $\\sym{Ri}$ and the current through it.', de: 'Du kennst die Spannung an $\\sym{Ri}$ und den Strom durch ihn.' } },
          { text: { en: "Ohm's law at $\\sym{Ri}$.", de: 'Das ohmsche Gesetz an $\\sym{Ri}$.' }, card: 'ohm' },
          { text: { en: '$\\sym{Ri} = \\frac{\\sym{Uq} - \\sym{Ukl}}{\\sym{I}}$', de: '$\\sym{Ri} = \\frac{\\sym{Uq} - \\sym{Ukl}}{\\sym{I}}$' }, card: 'open-short' },
        ],
    solution: fromShort
      ? say(
          (v) => `$\\sym{Ri} = \\frac{${v.uq}}{${v.ik}}$`,
          (v) => `$\\sym{Ri} = \\frac{${v.uq}}{${v.ik}}$`,
        )
      : say(
          (v) => `$\\sym{Ri} = \\frac{${v.uq} - ${v.ukl}}{${v.i}}$`,
          (v) => `$\\sym{Ri} = \\frac{${v.uq} - ${v.ukl}}{${v.i}}$`,
        ),
        working: working.inner,
  }));

  if (given === 'terminal')
    return [
      valueStation({
        id: 'drop',
        title: { en: 'Voltage across $\\sym{Ri}$', de: 'Spannung an $\\sym{Ri}$' },
        question: { en: 'How much voltage drops inside the battery, across $\\sym{Ri}$?', de: 'Wie viel Spannung fällt in der Batterie an $\\sym{Ri}$ ab?' },
        check: { part: RI, quantity: 'voltage' },
        after: ['loop-signs'],
        cards: ['real-source'],
        hints: [
          { en: 'Compare the two readings of the voltmeter.', de: 'Vergleiche die beiden Anzeigen des Voltmeters.' },
          { text: { en: 'What the terminals lose under load drops across $\\sym{Ri}$.', de: 'Was die Klemmen unter Last verlieren, fällt an $\\sym{Ri}$ ab.' }, card: 'real-source' },
          { en: '$U_i = \\sym{Uq} - \\sym{Ukl}$', de: '$U_i = \\sym{Uq} - \\sym{Ukl}$' },
        ],
        solution: say(
          (v) => `$U_i = ${v.uq} - ${v.ukl}$`,
          (v) => `$U_i = ${v.uq} - ${v.ukl}$`,
        ),
        working: working.drop,
      }),
      inner('drop', false),
      valueStation({
        id: 'load-resistance',
        title: { en: 'Load resistance $\\sym{RL}$', de: 'Lastwiderstand $\\sym{RL}$' },
        question: { en: `What resistance does ${en.load} have?`, de: `Welchen Widerstand hat ${de.load}?` },
        check: { part: RL, quantity: 'resistance' },
        after: ['loop-signs'],
        cards: ['ohm'],
        hints: [
          { en: 'What voltage is across the load?', de: 'Welche Spannung liegt an der Last?' },
          { text: { en: 'The terminal voltage, with the current $\\sym{I}$ through it.', de: 'Die Klemmenspannung; durch die Last fließt der Strom $\\sym{I}$.' }, card: 'ohm' },
          { en: '$\\sym{RL} = \\frac{\\sym{Ukl}}{\\sym{I}}$', de: '$\\sym{RL} = \\frac{\\sym{Ukl}}{\\sym{I}}$' },
        ],
        solution: say(
          (v) => `$\\sym{RL} = \\frac{${v.ukl}}{${v.i}}$`,
          (v) => `$\\sym{RL} = \\frac{${v.ukl}}{${v.i}}$`,
        ),
        working: working.load,
      }),
    ];
  if (given === 'short') return [inner('loop-signs', true), current('inner'), terminal];
  return [
    current('loop-signs'),
    terminal,
    valueStation({
      id: 'power-load',
      title: { en: 'Power of the load $\\sym{PL}$', de: 'Leistung der Last $\\sym{PL}$' },
      question: { en: `What power does ${en.load} draw?`, de: `Welche Leistung nimmt ${de.load} auf?` },
      check: { part: RL, quantity: 'power' },
      after: ['terminal-voltage'],
      cards: ['efficiency'],
      hints: [
        { text: { en: 'Power is voltage times current.', de: 'Leistung ist Spannung mal Strom.' }, card: 'efficiency' },
        { en: 'Take the voltage across the load, not $\\sym{Uq}$.', de: 'Nimm die Spannung an der Last, nicht $\\sym{Uq}$.' },
        { en: '$\\sym{PL} = \\sym{Ukl} \\cdot \\sym{I} = \\sym{RL} \\cdot \\sym{I}^2$', de: '$\\sym{PL} = \\sym{Ukl} \\cdot \\sym{I} = \\sym{RL} \\cdot \\sym{I}^2$' },
      ],
      solution: { en: '$\\sym{PL} = \\sym{Ukl} \\cdot \\sym{I}$', de: '$\\sym{PL} = \\sym{Ukl} \\cdot \\sym{I}$' },
      working: working.power,
    }),
  ];
}

/** Weiterdenken: short circuit, a cold battery, a second battery, load matching, efficiency. */
function further(random: Random, given: string, scenario: Scenario, values: Values, say: Say<'uq' | 'ri' | 'rl' | 'i' | 'ukl' | 'ik'>): Station[] {
  const { en, de } = namesOf(scenario);
  const working = realWorking(values, given);
  const stations: Station[] = [];
  // Where the datasheet gives the short-circuit current, asking for it again says nothing new.
  if (given !== 'short')
    stations.push(valueStation({
      id: 'short-circuit',
      kind: 'A22',
      title: { en: 'Short circuit', de: 'Kurzschluss' },
      question: {
        en: 'A spanner slips and joins the terminals A and B. What current flows now?',
        de: 'Ein Schraubenschlüssel rutscht ab und verbindet die Klemmen A und B. Welcher Strom fließt jetzt?',
      },
      check: { part: RI, quantity: 'current', changes: [{ part: RL, set: { r: '0\\Omega' } }] },
      after: ['model'],
      cards: ['open-short'],
      hints: [
        { en: 'What is left of the circuit when A and B are joined?', de: 'Was bleibt von der Schaltung, wenn A und B verbunden sind?' },
        { text: { en: 'Only $\\sym{Ri}$ limits the current.', de: 'Nur $\\sym{Ri}$ begrenzt den Strom.' }, card: 'open-short' },
        { en: '$\\sym{Ik} = \\frac{\\sym{Uq}}{\\sym{Ri}}$', de: '$\\sym{Ik} = \\frac{\\sym{Uq}}{\\sym{Ri}}$' },
      ],
      solution: {
        en: 'Only $\\sym{Ri}$ limits it: $\\sym{Ik} = \\frac{\\sym{Uq}}{\\sym{Ri}}$, many times the current with the load.',
        de: 'Nur $\\sym{Ri}$ begrenzt ihn: $\\sym{Ik} = \\frac{\\sym{Uq}}{\\sym{Ri}}$, ein Vielfaches des Stroms mit Last.',
      },
      working: working.short,
    }));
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
      { text: { en: 'What does a larger $\\sym{Ri}$ do to the current?', de: 'Was macht ein größeres $\\sym{Ri}$ mit dem Strom?' } },
      { text: { en: 'The resistances in series grow: less current flows.', de: 'Die Widerstände in Reihe wachsen: Es fließt weniger Strom.' }, card: 'real-source' },
      { text: { en: '$\\sym{Ukl} = \\sym{RL} \\cdot \\sym{I}$ and $P_L = \\sym{RL} \\cdot \\sym{I}^2$ follow the current.', de: '$\\sym{Ukl} = \\sym{RL} \\cdot \\sym{I}$ und $P_L = \\sym{RL} \\cdot \\sym{I}^2$ folgen dem Strom.' } },
    ],
    solution: {
      en: 'Less current flows, so $\\sym{Ukl} = \\sym{RL} \\cdot \\sym{I}$ and $P_L = \\sym{RL} \\cdot \\sym{I}^2$ fall with it.',
      de: 'Es fließt weniger Strom, also sinken $\\sym{Ukl} = \\sym{RL} \\cdot \\sym{I}$ und $P_L = \\sym{RL} \\cdot \\sym{I}^2$ mit ihm.',
    },
  });
  const inSeries = scenario.pair === 'series';
  stations.push(valueStation({
    id: 'pair',
    kind: 'A22',
    title: { en: 'A second battery', de: 'Eine zweite Batterie' },
    question: inSeries
      ? {
          en: `A second battery of the same kind is connected in series with the first. What current flows through ${en.loadObject} now?`,
          de: `Eine zweite, gleiche Batterie wird mit der ersten in Reihe geschaltet. Welcher Strom fließt jetzt durch ${de.loadObject}?`,
        }
      : {
          en: `A second battery of the same kind is connected in parallel with the first. What current flows through ${en.loadObject} now?`,
          de: `Eine zweite, gleiche Batterie wird zur ersten parallel geschaltet. Welcher Strom fließt jetzt durch ${de.loadObject}?`,
        },
    check: {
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
    after: ['model'],
    cards: ['real-source'],
    hints: inSeries
      ? [
          { text: { en: 'What adds up when two sources are in series?', de: 'Was addiert sich, wenn zwei Quellen in Reihe liegen?' } },
          { text: { en: 'Their source voltages add up, and so do their inner resistances.', de: 'Ihre Quellenspannungen addieren sich, und ihre Innenwiderstände auch.' }, card: 'real-source' },
          { text: { en: '$\\sym{I} = \\frac{2 \\sym{Uq}}{2 \\sym{Ri} + \\sym{RL}}$', de: '$\\sym{I} = \\frac{2 \\sym{Uq}}{2 \\sym{Ri} + \\sym{RL}}$' } },
        ]
      : [
          { text: { en: 'Two equal sources in parallel: what stays, what changes?', de: 'Zwei gleiche Quellen parallel: Was bleibt, was ändert sich?' } },
          {
            text: { en: 'The voltage stays $\\sym{Uq}$; the inner resistances lie in parallel, together $\\frac{\\sym{Ri}}{2}$.', de: 'Die Spannung bleibt $\\sym{Uq}$; die Innenwiderstände liegen parallel, zusammen $\\frac{\\sym{Ri}}{2}$.' },
            card: 'real-source',
          },
          { text: { en: '$\\sym{I} = \\frac{\\sym{Uq}}{\\sym{Ri} / 2 + \\sym{RL}}$', de: '$\\sym{I} = \\frac{\\sym{Uq}}{\\sym{Ri} / 2 + \\sym{RL}}$' } },
        ],
    solution: inSeries
      ? say(
          (v) => `Twice the voltage behind twice the inner resistance: $\\sym{I} = \\frac{2 \\cdot ${v.uq}}{2 \\cdot ${v.ri} + ${v.rl}}$.`,
          (v) => `Doppelte Spannung hinter doppeltem Innenwiderstand: $\\sym{I} = \\frac{2 \\cdot ${v.uq}}{2 \\cdot ${v.ri} + ${v.rl}}$.`,
        )
      : say(
          (v) => `The same voltage behind half the inner resistance: $\\sym{I} = \\frac{${v.uq}}{${v.ri} / 2 + ${v.rl}}$; a little more than before.`,
          (v) => `Dieselbe Spannung hinter halbem Innenwiderstand: $\\sym{I} = \\frac{${v.uq}}{${v.ri} / 2 + ${v.rl}}$; etwas mehr als vorher.`,
        ),
        working: working.pair(inSeries),
  }));
  stations.push({
    id: 'matching',
    kind: 'A6',
    title: { en: 'The most power', de: 'Die größte Leistung' },
    question: {
      en: 'With which load resistance $\\sym{RL}$ would the battery give the most power to its load?',
      de: 'Bei welchem Lastwiderstand $\\sym{RL}$ gibt die Batterie die größte Leistung an die Last ab?',
    },
    check: {
      type: 'choice',
      options: random.shuffle([
        { id: 'matched', text: { en: '$\\sym{RL} = \\sym{Ri}$', de: '$\\sym{RL} = \\sym{Ri}$' }, right: true },
        {
          id: 'small',
          text: { en: '$\\sym{RL}$ as small as possible', de: '$\\sym{RL}$ so klein wie möglich' },
          why: {
            en: 'At $\\sym{RL} = 0$ the most current flows, but no voltage is left across the load: $P_L = 0$.',
            de: 'Bei $\\sym{RL} = 0$ fließt der größte Strom, aber an der Last liegt keine Spannung mehr: $P_L = 0$.',
          },
        },
        {
          id: 'large',
          text: { en: '$\\sym{RL}$ as large as possible', de: '$\\sym{RL}$ so groß wie möglich' },
          why: {
            en: 'Almost all of $\\sym{Uq}$ is across a very large $\\sym{RL}$, but hardly any current flows: $P_L$ goes to zero.',
            de: 'An einem sehr großen $\\sym{RL}$ liegt fast die ganze $\\sym{Uq}$, aber es fließt kaum Strom: $P_L$ geht gegen null.',
          },
        },
        {
          id: 'same',
          text: { en: 'It makes no difference.', de: 'Das ist egal.' },
          why: {
            en: '$P_L = \\sym{RL} \\cdot \\sym{I}^2$ depends on $\\sym{RL}$ both itself and through the current.',
            de: '$P_L = \\sym{RL} \\cdot \\sym{I}^2$ hängt von $\\sym{RL}$ ab, direkt und über den Strom.',
          },
        },
      ]),
    },
    cards: ['efficiency'],
    hints: [
      { text: { en: 'What is $P_L$ at the two extremes, $\\sym{RL} = 0$ and $\\sym{RL}$ very large?', de: 'Wie groß ist $P_L$ an den beiden Enden, $\\sym{RL} = 0$ und $\\sym{RL}$ sehr groß?' } },
      { text: { en: 'Both give zero; the most lies in between.', de: 'Beide ergeben null; das Größte liegt dazwischen.' }, card: 'efficiency' },
      { text: { en: 'The maximum lies where $\\sym{RL}$ equals the inner resistance: load matching.', de: 'Das Maximum liegt dort, wo $\\sym{RL}$ gleich dem Innenwiderstand ist: Leistungsanpassung.' } },
    ],
    solution: {
      en: 'At $\\sym{RL} = \\sym{Ri}$ (load matching); then half of the power stays in the battery as heat.',
      de: 'Bei $\\sym{RL} = \\sym{Ri}$ (Leistungsanpassung); dann bleibt die Hälfte der Leistung als Wärme in der Batterie.',
    },
  });
  const plain = (x: number) => String(significant(x, 10));
  stations.push(valueStation({
    id: 'efficiency',
    kind: 'A22',
    title: { en: 'Efficiency', de: 'Wirkungsgrad' },
    question: {
      en: `What share of the power the battery converts reaches ${en.toLoad}? Give the efficiency $\\eta$ in percent.`,
      de: `Welcher Anteil der Leistung, die die Batterie umsetzt, kommt ${de.toLoad} an? Gib den Wirkungsgrad $\\eta$ in Prozent an.`,
    },
    check: { expected: `\\frac{${plain(values.rl)}}{${plain(values.ri)}+${plain(values.rl)}}\\cdot 100\\,\\%` },
    placeholder: '50%',
    after: ['model'],
    cards: ['efficiency'],
    hints: [
      { en: 'What power does the battery convert, and what power does the load absorb?', de: 'Welche Leistung setzt die Batterie um, welche nimmt die Last auf?' },
      { text: { en: '$P_q = \\sym{Uq} \\cdot \\sym{I}$ and $P_L = \\sym{Ukl} \\cdot \\sym{I}$.', de: '$P_q = \\sym{Uq} \\cdot \\sym{I}$ und $P_L = \\sym{Ukl} \\cdot \\sym{I}$.' }, card: 'efficiency' },
      { en: '$\\eta = \\frac{P_L}{P_q} = \\frac{\\sym{Ukl}}{\\sym{Uq}} = \\frac{\\sym{RL}}{\\sym{Ri} + \\sym{RL}}$', de: '$\\eta = \\frac{P_L}{P_q} = \\frac{\\sym{Ukl}}{\\sym{Uq}} = \\frac{\\sym{RL}}{\\sym{Ri} + \\sym{RL}}$' },
    ],
    solution: say(
      (v) => `$\\eta = \\frac{\\sym{RL}}{\\sym{Ri} + \\sym{RL}} = \\frac{${v.rl}}{${v.ri} + ${v.rl}}$`,
      (v) => `$\\eta = \\frac{\\sym{RL}}{\\sym{Ri} + \\sym{RL}} = \\frac{${v.rl}}{${v.ri} + ${v.rl}}$`,
    ),
    working: working.efficiency,
  }));
  return stations;
}

export function makeRealSource(random: Random, given: string, scenario: Scenario): Sheet {
  return realSourceSheet(random, given, scenario, drawValues(random, scenario, given));
}

/** The worksheet of `scenario` with the values `values` drawn for it, as an exam part takes it too. */
export function realSourceSheet(random: Random, given: string, scenario: Scenario, values: Values): Sheet {
  const say = writer({ uq: volts(values.uq), ri: ohms(values.ri), rl: ohms(values.rl), i: amperes(values.i), ukl: volts(values.ukl), ik: amperes(values.ik) });
  const { en, de } = namesOf(scenario);
  const circuit = circuitOf(values);
  const battery = circuit.frames.find((f) => f.id === 'battery')!;
  const load = circuit.frames.find((f) => f.id === 'load')!;
  const [laid] = frameLayouts([{ ...battery, label: '' }], circuit.elements, FRAME_KIT);

  // The sub-tasks as on paper, each under its part.
  const tasks: Both[] = [
    { en: `Sketch an equivalent circuit of ${en.object}.`, de: `Skizzieren Sie ein Ersatzschaltbild für ${de.object}.` },
    { en: 'Draw the reference arrows and set up the loop rule.', de: 'Zeichnen Sie die Zählpfeile ein, und stellen Sie die Maschenregel auf.' },
    given === 'source'
      ? {
          en: `Calculate the current, the terminal voltage and the power that ${en.load} draws.`,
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
  ];
  return {
    intro: INTRO,
    scenario: scenarioText(scenario, given, say),
    // The battery's parts come with the model chosen in "What is inside the battery?"; until then its frame is a "?".
    figure: {
      kind: 'circuit',
      circuit: circuit.elements.filter((e) => !battery.members.includes(e.id)),
      frames: [
        { id: 'battery', label: label(scenario.source), members: [], terminals: [], closed: true, box: laid.rect },
        { ...(load as LaidFrame), label: label(scenario.load) },
      ],
      // What the text gives no value for: worked out from the two readings.
      ...(given === 'terminal' ? { open: ['Ri', 'RL'] } : given === 'short' ? { open: ['Ri'] } : {}),
      frameCards: { battery: 'real-source', load: 'ohm' },
      caption: CAPTION,
    },
    parts: [
      {
        title: { en: 'a) Equivalent circuit', de: 'a) Ersatzschaltbild' },
        task: tasks[0],
        stations: [
          given_(given, say),
          askedStation(ASKED[given] ?? ASKED.source, ['given']),
          {
            id: 'model',
            kind: 'A1',
            title: { en: 'What is inside the battery?', de: 'Was steckt in der Batterie?' },
            question: {
              en: `The frame “${label(scenario.source).en}” is still empty. Which model fits ${en.object} as the task describes it?`,
              de: `Der Rahmen „${label(scenario.source).de}“ ist noch leer. Welches Modell passt zum Aufgabentext?`,
            },
            check: { type: 'model', frame: 'battery', options: models(random, circuit, battery, values) },
            caption: { en: 'Choose in “What is inside the battery?” what goes into the frame “?”.', de: 'Wähle in „Was steckt in der Batterie?“, was in den Rahmen „?“ gehört.' },
            cards: ['real-source'],
            hints: [
              { text: { en: 'What happens to the voltage at the terminals when current flows?', de: 'Was passiert mit der Spannung an den Klemmen, wenn Strom fließt?' } },
              {
                text: { en: 'It falls a little: part of the voltage drops inside the battery.', de: 'Sie sinkt ein wenig: Ein Teil der Spannung fällt schon in der Batterie ab.' },
                card: 'real-source',
              },
              {
                text: {
                  en: 'A source voltage with a resistor in series: $\\sym{Ri} \\cdot \\sym{I}$ drops across the resistor, more the more current flows.',
                  de: 'Eine Quellenspannung mit einem Widerstand in Reihe: Am Widerstand fällt $\\sym{Ri} \\cdot \\sym{I}$ ab, umso mehr, je mehr Strom fließt.',
                },
              },
            ],
            solution: { en: 'A source voltage $\\sym{Uq}$ with the inner resistance $\\sym{Ri}$ in series.', de: 'Eine Quellenspannung $\\sym{Uq}$ mit dem Innenwiderstand $\\sym{Ri}$ in Reihe.' },
          },
          whyDrop(random, scenario),
        ],
      },
      { title: { en: 'b) Arrows and the loop rule', de: 'b) Zählpfeile und Maschenregel' }, task: tasks[1], stations: arrowsAndLoop(scenario) },
      { title: { en: 'c) Calculation', de: 'c) Berechnung' }, task: tasks[2], stations: [...afterAsked(calculations(given, scenario, say, values)), ownStation(['model'])] },
    ],
    further: further(random, given, scenario, values, say),
    cards: CARDS,
  };
}

export const REAL_SOURCE = defineGenerator({
  id: 'real-source',
  family: 'B6',
  title: { en: 'Real voltage source', de: 'Reale Spannungsquelle' },
  summary: { en: 'Batteries with an inner resistance: why the voltage drops under load.', de: 'Batterien mit Innenwiderstand: warum die Spannung unter Last sinkt.' },
  given: GIVEN,
  scenarios: SCENARIOS,
  make: makeRealSource,
});
