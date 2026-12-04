import { terminals } from '@quantus/circuit/model';
import type { FrameTerminal } from '@quantus/schematic/frames';
import type { Point } from '@quantus/schematic/geometry';
import { loop, parallel, part, series, type Net, type Part } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, engine, ohms, resistor, significant, stepped, volts } from '../generate/values';
import type { Localized } from '../texts';
import { checkOrder } from '../worksheet/answers';
import type { Change, ChoiceOption, InfoCard, MethodStep, SourceQuantity, Station, Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { OHM, PARALLEL_CARD, QUANTITIES, SERIES_CARD } from './cards';
import { askedStation, CAPTION, givenStation, INTRO, ownStation, PLACEHOLDER } from './common';
import { writer } from './text';

/**
 * B12 Equivalent source and superposition: whatever sits between two terminals A and B, seen from
 * there, is a voltage source $U_0$ with $R_i$ in series (Thévenin), or a current source $I_k$
 * with $R_i$ beside it (Norton). A sensor's divider seen by the input it feeds, an amplifier
 * behind an attenuator, two supplies on one heated blanket (by superposition), a current-loop
 * transmitter with its measuring resistor. The task asks for the Thévenin or the Norton source.
 */

/** The values of a task: sources in volts or amperes, resistors in ohms, by part id. */
type Values = Record<string, number>;

interface Scenario {
  id: string;
  setting: Localized;
  /** The frame around the network, and the load's. */
  network: Localized;
  load: Localized;
  draw(random: Random): Values;
  /** The source on the left: a voltage source U, or a current source Iq. */
  source: 'voltage' | 'current';
  /** The parts above A, from the top down, and what lies between A and B besides the load. */
  upper: string[];
  /** A second source in the branch between A and B (superposition). */
  second?: boolean;
  /** U_0, R_i and I_k in the parts' symbols, LaTeX. */
  formulas: Record<SourceQuantity, string>;
  /** The symbol of each part, by id. */
  symbols: Record<string, string>;
}

const E = (random: Random, min: number, max: number) => resistor(random, min, max);

export const SCENARIOS: Scenario[] = [
  {
    id: 'sensor',
    setting: {
      en: 'A temperature sensor $R_2$ sits under a fixed resistor $R_1$; the input of a measuring device $R_L$ reads the voltage across the sensor.',
      de: 'Ein Temperatursensor $R_2$ sitzt unter einem festen Widerstand $R_1$; der Eingang eines Messgeräts $R_L$ misst die Spannung am Sensor.',
    },
    network: { en: 'Sensor circuit', de: 'Sensorschaltung' },
    load: { en: 'Input', de: 'Eingang' },
    draw: (random) => ({ U: random.pick([3.3, 5, 10]), R1: E(random, 1000, 22000), R2: E(random, 1000, 47000), RL: E(random, 4700, 100000) }),
    source: 'voltage',
    upper: ['R1'],
    formulas: { voltage: 'U \\cdot \\frac{R_{2}}{R_{1} + R_{2}}', resistance: '\\frac{R_{1} R_{2}}{R_{1} + R_{2}}', current: '\\frac{U}{R_{1}}' },
    symbols: { U: 'U', R1: 'R_{1}', R2: 'R_{2}', RL: 'R_{L}' },
  },
  {
    id: 'pad',
    setting: {
      en: 'An amplifier with the output resistance $R_a$ drives a loudspeaker $R_L$ through an attenuator of $R_1$ in series and $R_2$ across the speaker.',
      de: 'Ein Verstärker mit dem Ausgangswiderstand $R_a$ treibt einen Lautsprecher $R_L$ über einen Abschwächer aus $R_1$ in Reihe und $R_2$ parallel zum Lautsprecher.',
    },
    network: { en: 'Amplifier and attenuator', de: 'Verstärker und Abschwächer' },
    load: { en: 'Speaker', de: 'Lautsprecher' },
    draw: (random) => ({ U: stepped(random, 4, 12, 1), Ra: random.pick([0.5, 1, 2]), R1: E(random, 2.2, 10), R2: E(random, 4.7, 22), RL: random.pick([4, 8]) }),
    source: 'voltage',
    upper: ['Ra', 'R1'],
    formulas: { voltage: 'U \\cdot \\frac{R_{2}}{R_{a} + R_{1} + R_{2}}', resistance: '\\frac{(R_{a} + R_{1}) R_{2}}{R_{a} + R_{1} + R_{2}}', current: '\\frac{U}{R_{a} + R_{1}}' },
    symbols: { U: 'U', Ra: 'R_{a}', R1: 'R_{1}', R2: 'R_{2}', RL: 'R_{L}' },
  },
  {
    id: 'chargers',
    setting: {
      en: 'In a motorhome the alternator, with $U_1$ through its cable $R_1$, and a charger, with $U_2$ through its cable $R_2$, feed a heated blanket $R_L$ together.',
      de: 'Im Wohnmobil speisen die Lichtmaschine mit $U_1$ über ihr Kabel $R_1$ und ein Ladegerät mit $U_2$ über sein Kabel $R_2$ gemeinsam eine Heizdecke $R_L$.',
    },
    network: { en: 'Alternator and charger', de: 'Lichtmaschine und Ladegerät' },
    load: { en: 'Heated blanket', de: 'Heizdecke' },
    draw: (random) => {
      const u1 = random.pick([12, 13.8, 14.4]);
      return { U1: u1, U2: random.pick([12, 13.8, 14.4].filter((u) => u !== u1)), R1: random.pick([0.5, 1, 1.5, 2]), R2: random.pick([0.5, 1, 1.5, 2]), RL: stepped(random, 4, 10, 1) };
    },
    source: 'voltage',
    upper: ['R1'],
    second: true,
    formulas: {
      voltage: '\\frac{U_{1} R_{2} + U_{2} R_{1}}{R_{1} + R_{2}}',
      resistance: '\\frac{R_{1} R_{2}}{R_{1} + R_{2}}',
      current: '\\frac{U_{1}}{R_{1}} + \\frac{U_{2}}{R_{2}}',
    },
    symbols: { U1: 'U_{1}', U2: 'U_{2}', R1: 'R_{1}', R2: 'R_{2}', RL: 'R_{L}' },
  },
  {
    id: 'transmitter',
    setting: {
      en: 'A pressure transmitter drives a current $I_q$ down a long cable $R_1$; a measuring resistor $R_2$ turns it into a voltage, which a display $R_L$ reads.',
      de: 'Ein Drucktransmitter treibt einen Strom $I_q$ durch ein langes Kabel $R_1$; ein Messwiderstand $R_2$ macht daraus eine Spannung, die eine Anzeige $R_L$ anzeigt.',
    },
    network: { en: 'Transmitter and cable', de: 'Transmitter und Kabel' },
    load: { en: 'Display', de: 'Anzeige' },
    draw: (random) => ({ Iq: stepped(random, 0.004, 0.02, 0.001), R1: random.pick([10, 22, 47, 100]), R2: random.pick([100, 250, 500]), RL: E(random, 1000, 10000) }),
    source: 'current',
    upper: ['R1'],
    formulas: { voltage: 'I_{q} R_{2}', resistance: 'R_{2}', current: 'I_{q}' },
    symbols: { Iq: 'I_{q}', R1: 'R_{1}', R2: 'R_{2}', RL: 'R_{L}' },
  },
];

/**
 * What the task asks for: the Thévenin source, or the Norton source. The network is given alike
 * in both, so the labels say what is asked.
 */
export const GIVEN: Variant[] = [
  { id: 'thevenin', label: { en: 'Asked: Thévenin source, U₀ and Rᵢ', de: 'Gesucht: Ersatzspannungsquelle, U₀ und Rᵢ' } },
  { id: 'norton', label: { en: 'Asked: Norton source, Iₖ and Rᵢ', de: 'Gesucht: Ersatzstromquelle, Iₖ und Rᵢ' } },
];

export const LOAD = 'RL';

/** A value as Quantus reads it in a part's field. */
const fieldOf = (id: string, value: number) => (id === 'Iq' ? engine(amperes(value)) : id.startsWith('U') ? engine(volts(value)) : engine(ohms(value)));

/** The part of a value: a source or a resistor. */
function partOf(id: string, v: Values, flipped = false): Part {
  if (id === 'Iq') return { id, kind: 'currentSource', i: fieldOf(id, v[id]), flipped };
  if (id.startsWith('U')) return { id, kind: 'voltageSource', u: fieldOf(id, v[id]), flipped };
  return { id, kind: 'resistor', r: fieldOf(id, v[id]) };
}

/**
 * The circuit: the source on the left (plus at the top, a current source driving upwards), the
 * parts above A down the right, and between A and B the second branch (a resistor, or a source
 * with its cable), the load beside it. A and B are where the load's branch joins it.
 */
export function equivalentCircuit(scenario: Scenario, v: Values) {
  const left = scenario.source === 'current' ? part(partOf('Iq', v, true)) : part(partOf(scenario.second ? 'U1' : 'U', v));
  const between: Net = scenario.second ? series([part(partOf('U2', v, true)), part(partOf('R2', v))]) : part(partOf('R2', v));
  const upper = [...scenario.upper].reverse().map((id) => part(partOf(id, v)));
  const { elements } = loop(left, series([parallel([between, part(partOf(LOAD, v))]), ...upper]));
  // The column of the branch between A and B, and the wires to the load's branch beside it.
  const r2 = elements.find((e) => e.id === 'R2')!;
  const column = Object.values(terminals(r2))[0]!.x;
  const load = elements.find((e) => e.id === LOAD)!;
  const side = Math.sign(load.x - column);
  const rails = elements.filter((e) => e.kind === 'wire' && e.y === e.y2 && Math.min(e.x, e.x2!) * side <= column * side && Math.max(e.x, e.x2!) * side > column * side);
  const [a, b] = rails.map((w) => ({ x: column, y: w.y })).sort((p, q) => p.y - q.y);
  const network = elements.filter((e) => e.id !== LOAD && [...Object.values(terminals(e))].every((p) => p!.x * side <= column * side)).map((e) => e.id);
  const terminalAt = (at: Point, name: string): FrameTerminal => {
    const member = elements.find((e) => network.includes(e.id) && Object.values(terminals(e)).some((p) => p!.x === at.x && p!.y === at.y))!;
    return { part: member.id, pin: Object.values(terminals(member)).findIndex((p) => p!.x === at.x && p!.y === at.y), name };
  };
  return { elements, at: [a, b] as [Point, Point], network, terminals: [terminalAt(a, 'A'), terminalAt(b, 'B')] };
}

/** Draws values whose equivalent source is a sensible one: A positive against B, the load not shorting it. */
export function drawValues(random: Random, scenario: Scenario): Values {
  return drawUntil(
    () => scenario.draw(random),
    (v) => {
      if (scenario.id === 'chargers') return v.U1 !== v.U2;
      return true;
    },
  );
}

/** The value checks of the equivalent source. */
const sourceCheck = (quantity: SourceQuantity, at: [Point, Point], network: string[], changes?: Change[]) => ({
  type: 'value' as const,
  source: quantity,
  at,
  network,
  ...(changes ? { changes } : {}),
});

const THEVENIN_CARD: InfoCard = {
  id: 'thevenin',
  title: { en: 'Equivalent voltage source (Thévenin)', de: 'Ersatzspannungsquelle (Thévenin)' },
  body: [
    {
      en: 'Any network of sources and resistors, seen from two terminals A and B, acts like one voltage source $U_0$ with one resistance $R_i$ in series. Any load on A and B draws the same current from both.',
      de: 'Jedes Netz aus Quellen und Widerständen wirkt, von zwei Klemmen A und B aus gesehen, wie eine Spannungsquelle $U_0$ mit einem Widerstand $R_i$ in Reihe. Durch jede Last an A und B fließt bei beiden derselbe Strom.',
    },
    {
      en: '$U_0$ is the voltage between A and B with nothing on them (open circuit). $R_i$ is the resistance between A and B with every source set to zero: a voltage source becomes a wire, a current source a gap.',
      de: '$U_0$ ist die Spannung zwischen A und B, wenn nichts angeschlossen ist (Leerlauf). $R_i$ ist der Widerstand zwischen A und B, wenn jede Quelle null gesetzt ist: Eine Spannungsquelle wird zum Draht, eine Stromquelle zur Lücke.',
    },
  ],
  formula: 'I_L = \\frac{U_0}{R_i + R_L} \\qquad U_0 = R_i \\cdot I_k',
};

const NORTON_CARD: InfoCard = {
  id: 'norton',
  title: { en: 'Equivalent current source (Norton)', de: 'Ersatzstromquelle (Norton)' },
  body: [
    {
      en: 'The same network acts just as well like a current source $I_k$ with $R_i$ in parallel. $I_k$ is the current through a wire joining A and B (short circuit); $R_i$ is the same as for Thévenin.',
      de: 'Dasselbe Netz wirkt ebenso wie eine Stromquelle $I_k$ mit $R_i$ parallel dazu. $I_k$ ist der Strom durch einen Draht zwischen A und B (Kurzschluss); $R_i$ ist derselbe wie bei Thévenin.',
    },
  ],
  formula: 'I_k = \\frac{U_0}{R_i} \\qquad I_L = I_k \\cdot \\frac{R_i}{R_i + R_L}',
};

const SUPERPOSITION_CARD: InfoCard = {
  id: 'superposition',
  title: { en: 'Superposition', de: 'Überlagerung' },
  body: [
    {
      en: 'In a network of resistors, what several sources do together is the sum of what each does alone. Keep one source, set the others to zero (a voltage source a wire), work out its share; then add the shares.',
      de: 'In einem Netz aus Widerständen ist, was mehrere Quellen zusammen bewirken, die Summe dessen, was jede allein bewirkt. Behalte eine Quelle, setze die anderen null (eine Spannungsquelle wird zum Draht), rechne ihren Anteil aus; dann addiere die Anteile.',
    },
  ],
  formula: "U_0 = U_0' + U_0''",
};

/** A1: what can replace the network, seen from A and B; both equivalent sources are right. */
function modelStation(random: Random): Station {
  const U0 = part({ id: 'U0', kind: 'voltageSource' });
  const Ik = part({ id: 'Ik', kind: 'currentSource', flipped: true });
  const Ri = part({ id: 'Ri', kind: 'resistor' });
  const RL = part({ id: 'RL', kind: 'resistor' });
  const options: ChoiceOption[] = [
    { id: 'thevenin', text: { en: '$U_0$ with $R_i$ in series', de: '$U_0$ mit $R_i$ in Reihe' }, picture: loop(U0, series([RL, Ri])).elements, right: true },
    { id: 'norton', text: { en: '$I_k$ with $R_i$ in parallel', de: '$I_k$ mit $R_i$ parallel' }, picture: loop(Ik, parallel([Ri, RL])).elements, right: true },
    {
      id: 'ideal',
      text: { en: '$U_0$ alone', de: '$U_0$ allein' },
      picture: loop(U0, RL).elements,
      why: { en: 'Then the voltage at A and B would never sag under load; the network’s resistors make it sag.', de: 'Dann sänke die Spannung an A und B unter Last nie; die Widerstände des Netzes lassen sie sinken.' },
    },
    {
      id: 'beside',
      text: { en: '$U_0$ with $R_i$ in parallel', de: '$U_0$ mit $R_i$ parallel' },
      picture: loop(U0, parallel([Ri, RL])).elements,
      why: { en: 'A resistance in parallel with an ideal voltage source changes nothing at the load: it must lie in series.', de: 'Ein Widerstand parallel zu einer idealen Spannungsquelle ändert an der Last nichts: Er muss in Reihe liegen.' },
    },
  ];
  return {
    id: 'model',
    kind: 'A1',
    title: { en: 'What replaces the network?', de: 'Was ersetzt das Netz?' },
    question: {
      en: 'Seen from A and B, the network in the frame acts like a simpler circuit. Which ones can replace it? Choose every one that can.',
      de: 'Von A und B aus gesehen wirkt das Netz im Rahmen wie eine einfachere Schaltung. Welche können es ersetzen? Wähle jede, die es kann.',
    },
    check: { type: 'choice', multiple: true, options: random.shuffle(options) },
    cards: ['thevenin', 'norton'],
    caption: { en: 'Look at the network in the frame from A and B only.', de: 'Sieh das Netz im Rahmen nur von A und B aus an.' },
    hints: [
      { text: { en: 'What does the load notice of the network?', de: 'Was merkt die Last vom Netz?' } },
      { text: { en: 'A voltage that sags as more current is drawn: a source with an inner resistance.', de: 'Eine Spannung, die sinkt, je mehr Strom gezogen wird: eine Quelle mit Innenwiderstand.' }, card: 'thevenin' },
      { text: { en: 'That can be a voltage source with $R_i$ in series, or a current source with $R_i$ in parallel.', de: 'Das kann eine Spannungsquelle mit $R_i$ in Reihe sein, oder eine Stromquelle mit $R_i$ parallel dazu.' }, card: 'norton' },
    ],
    solution: { en: 'Both equivalent sources: $U_0$ with $R_i$ in series, and $I_k$ with $R_i$ in parallel.', de: 'Beide Ersatzquellen: $U_0$ mit $R_i$ in Reihe, und $I_k$ mit $R_i$ parallel.' },
  };
}

/** A23: the steps of the method asked, shuffled so that they start out of order. */
function orderStation(random: Random, scenario: Scenario, given: string): Station {
  const norton = given === 'norton';
  const step = (id: string, en: string, de: string): MethodStep => ({ id, text: { en, de } });
  const steps: MethodStep[] = scenario.second
    ? [
        step('one', 'Keep $U_1$, replace $U_2$ by a wire; work out the share $U_0\'$ between A and B.', 'Behalte $U_1$, ersetze $U_2$ durch einen Draht; rechne den Anteil $U_0\'$ zwischen A und B aus.'),
        step('two', 'Keep $U_2$, replace $U_1$ by a wire; work out the share $U_0\'\'$.', 'Behalte $U_2$, ersetze $U_1$ durch einen Draht; rechne den Anteil $U_0\'\'$ aus.'),
        step('add', 'Add the shares: $U_0 = U_0\' + U_0\'\'$.', 'Addiere die Anteile: $U_0 = U_0\' + U_0\'\'$.'),
        step('resistance', 'Replace both sources by wires; work out $R_i$ between A and B.', 'Ersetze beide Quellen durch Drähte; rechne $R_i$ zwischen A und B aus.'),
        step('load', 'Put the load back: $I_L = \\frac{U_0}{R_i + R_L}$.', 'Schließe die Last wieder an: $I_L = \\frac{U_0}{R_i + R_L}$.'),
      ]
    : [
        step('off', 'Take the load off A and B.', 'Nimm die Last von A und B ab.'),
        norton
          ? step('source', 'Join A and B with a wire; the current through it is $I_k$.', 'Verbinde A und B mit einem Draht; der Strom hindurch ist $I_k$.')
          : step('source', 'Work out the voltage between A and B: that is $U_0$.', 'Rechne die Spannung zwischen A und B aus: Das ist $U_0$.'),
        step('zero', 'Set every source to zero: a voltage source becomes a wire, a current source a gap.', 'Setze jede Quelle null: Eine Spannungsquelle wird zum Draht, eine Stromquelle zur Lücke.'),
        step('resistance', 'Work out the resistance between A and B: that is $R_i$.', 'Rechne den Widerstand zwischen A und B aus: Das ist $R_i$.'),
        step('load', 'Put the load back on the equivalent source and work out its current.', 'Schließe die Last an die Ersatzquelle an und rechne ihren Strom aus.'),
      ];
  const free: [string, string][] = scenario.second
    ? [
        ['one', 'two'],
        ['resistance', 'one'],
        ['resistance', 'two'],
        ['resistance', 'add'],
      ]
    : [
        ['source', 'zero'],
        ['source', 'resistance'],
      ];
  const check = { type: 'order' as const, steps, free, start: random.shuffle(steps.map((s) => s.id)) };
  // Shown out of order, so there is something to do.
  if (checkOrder(check, check.start).kind === 'right') check.start = [...check.start.slice(1), check.start[0]];
  return {
    id: 'order',
    kind: 'A23',
    title: { en: 'The method in order', de: 'Das Verfahren in Reihenfolge' },
    question: { en: 'Put the steps of the method in the order you take them.', de: 'Bringe die Schritte des Verfahrens in die Reihenfolge, in der du sie ausführst.' },
    check,
    cards: [scenario.second ? 'superposition' : norton ? 'norton' : 'thevenin'],
    hints: [
      { text: { en: 'What must be off before you look from A and B?', de: 'Was muss weg sein, bevor du von A und B aus schaust?' } },
      { text: { en: 'The load: the equivalent source is the network without it.', de: 'Die Last: Die Ersatzquelle ist das Netz ohne sie.' } },
      { text: { en: 'The source value and $R_i$ may come in either order; the load comes back last.', de: 'Quellenwert und $R_i$ dürfen in beliebiger Reihenfolge kommen; die Last wird zuletzt wieder angeschlossen.' } },
    ],
    solution: { en: 'In the order shown in the info card.', de: 'In der Reihenfolge der Infokarte.' },
  };
}

export function makeThevenin(random: Random, given: string): Worksheet {
  const scenario = random.pick(SCENARIOS);
  const v = drawValues(random, scenario);
  const { elements, at, network, terminals: ends } = equivalentCircuit(scenario, v);
  const norton = given === 'norton';
  const ids = Object.keys(scenario.symbols);
  const listed = (language: 'en' | 'de') =>
    ids
      .map((id) => {
        const amount = id === 'Iq' ? amperes(v[id]) : id.startsWith('U') ? volts(v[id]) : ohms(v[id]);
        return `$${scenario.symbols[id]} = ${writer({ x: amount })((w) => w.x, (w) => w.x)[language]}$`;
      })
      .join(', ');
  const values = Object.fromEntries(ids.filter((id) => id !== LOAD).map((id) => [scenario.symbols[id], String(v[id])]));

  const asked: SourceQuantity = norton ? 'current' : 'voltage';
  const first: Station = {
    id: 'source',
    kind: 'A10',
    title: norton ? { en: 'Short-circuit current $I_k$', de: 'Kurzschlussstrom $I_k$' } : { en: 'Open-circuit voltage $U_0$', de: 'Leerlaufspannung $U_0$' },
    question: norton
      ? { en: 'A and B are joined by a wire. What current flows through it?', de: 'A und B werden mit einem Draht verbunden. Welcher Strom fließt hindurch?' }
      : { en: 'With the load taken off, what voltage is there between A and B?', de: 'Welche Spannung liegt zwischen A und B, wenn die Last abgenommen ist?' },
    check: sourceCheck(asked, at, network),
    placeholder: norton ? PLACEHOLDER.current : PLACEHOLDER.voltage,
    after: ['model'],
    cards: [norton ? 'norton' : 'thevenin'],
    hints: norton
      ? [
          { text: { en: 'What happens to the branch between A and B when a wire joins them?', de: 'Was passiert mit dem Zweig zwischen A und B, wenn ein Draht sie verbindet?' } },
          { text: { en: 'It is bridged: the whole current comes through the wire.', de: 'Er ist überbrückt: Der ganze Strom kommt durch den Draht.' }, card: 'norton' },
          { text: { en: `$I_k = ${scenario.formulas.current}$`, de: `$I_k = ${scenario.formulas.current}$` } },
        ]
      : [
          { text: { en: 'With nothing on A and B, what does the network look like?', de: 'Wie sieht das Netz aus, wenn an A und B nichts hängt?' } },
          { text: { en: scenario.second ? 'Two sources: work out each one’s share alone, then add.' : 'A divider, or a source feeding a resistor.', de: scenario.second ? 'Zwei Quellen: Rechne den Anteil jeder allein, dann addiere.' : 'Ein Teiler, oder eine Quelle an einem Widerstand.' }, card: scenario.second ? 'superposition' : 'thevenin' },
          { text: { en: `$U_0 = ${scenario.formulas.voltage}$`, de: `$U_0 = ${scenario.formulas.voltage}$` } },
        ],
    solution: norton ? { en: `$I_k = ${scenario.formulas.current}$`, de: `$I_k = ${scenario.formulas.current}$` } : { en: `$U_0 = ${scenario.formulas.voltage}$`, de: `$U_0 = ${scenario.formulas.voltage}$` },
  };
  const equation: Station = {
    id: 'equation',
    kind: 'A9',
    title: norton ? { en: 'The formula for $I_k$', de: 'Die Formel für $I_k$' } : { en: 'The formula for $U_0$', de: 'Die Formel für $U_0$' },
    question: {
      en: `Write ${norton ? '$I_k$' : '$U_0$'} as a formula of the parts, with their symbols.`,
      de: `Schreibe ${norton ? '$I_k$' : '$U_0$'} als Formel der Bauteile, mit ihren Formelzeichen.`,
    },
    check: { type: 'equation', expected: [`${norton ? 'I_{k}' : 'U_{0}'} = ${scenario.formulas[asked]}`], values },
    placeholder: norton ? 'I_k = \\frac{U}{R_1}' : 'U_0 = U \\cdot \\frac{R_2}{R_1+R_2}',
    after: ['source'],
    cards: [norton ? 'norton' : 'thevenin'],
    hints: first.hints,
    solution: first.solution,
  };
  const resistance: Station = {
    id: 'resistance',
    kind: 'A10',
    title: { en: 'Internal resistance $R_i$', de: 'Innenwiderstand $R_i$' },
    question: { en: 'What resistance is there between A and B with every source set to zero?', de: 'Welcher Widerstand liegt zwischen A und B, wenn jede Quelle null gesetzt ist?' },
    check: sourceCheck('resistance', at, network),
    placeholder: PLACEHOLDER.resistance,
    after: ['model'],
    cards: ['thevenin', 'parallel'],
    hints: [
      { text: { en: 'What does a voltage source become when set to zero, and a current source?', de: 'Was wird aus einer Spannungsquelle, wenn sie null gesetzt ist, und aus einer Stromquelle?' }, card: 'thevenin' },
      {
        text:
          scenario.source === 'current'
            ? { en: 'A current source becomes a gap: what is in series with it carries no current.', de: 'Eine Stromquelle wird zur Lücke: Was mit ihr in Reihe liegt, führt keinen Strom.' }
            : { en: 'A wire: then look from A and B at what is left, in series and in parallel.', de: 'Ein Draht: Dann sieh von A und B aus, was übrig bleibt, in Reihe und parallel.' },
        card: 'parallel',
      },
      { text: { en: `$R_i = ${scenario.formulas.resistance}$`, de: `$R_i = ${scenario.formulas.resistance}$` } },
    ],
    solution: { en: `$R_i = ${scenario.formulas.resistance}$`, de: `$R_i = ${scenario.formulas.resistance}$` },
  };
  const load: Station = {
    id: 'load',
    kind: 'A10',
    title: { en: 'Current through the load', de: 'Strom durch die Last' },
    question: { en: 'The load is back on A and B. What current flows through it?', de: 'Die Last hängt wieder an A und B. Welcher Strom fließt durch sie?' },
    check: { type: 'value', part: LOAD, quantity: 'current' },
    placeholder: PLACEHOLDER.current,
    after: ['source', 'resistance'],
    cards: [norton ? 'norton' : 'thevenin'],
    hints: [
      { text: { en: 'Replace the network by its equivalent source.', de: 'Ersetze das Netz durch seine Ersatzquelle.' }, card: norton ? 'norton' : 'thevenin' },
      { text: norton ? { en: '$I_k$ splits between $R_i$ and $R_L$.', de: '$I_k$ teilt sich auf $R_i$ und $R_L$ auf.' } : { en: '$U_0$ drives the current through $R_i$ and $R_L$ in series.', de: '$U_0$ treibt den Strom durch $R_i$ und $R_L$ in Reihe.' } },
      { text: norton ? { en: '$I_L = I_k \\cdot \\frac{R_i}{R_i + R_L}$', de: '$I_L = I_k \\cdot \\frac{R_i}{R_i + R_L}$' } : { en: '$I_L = \\frac{U_0}{R_i + R_L}$', de: '$I_L = \\frac{U_0}{R_i + R_L}$' } },
    ],
    solution: norton ? { en: '$I_L = I_k \\cdot \\frac{R_i}{R_i + R_L}$', de: '$I_L = I_k \\cdot \\frac{R_i}{R_i + R_L}$' } : { en: '$I_L = \\frac{U_0}{R_i + R_L}$', de: '$I_L = \\frac{U_0}{R_i + R_L}$' },
  };
  // Superposition: each supply's share alone, the other replaced by a wire.
  const shares: Station[] = scenario.second
    ? (['U1', 'U2'] as const).map((id, k) => {
        const other = elements.find((e) => e.id === (id === 'U1' ? 'U2' : 'U1'))!;
        const symbol = k === 0 ? "U_0'" : "U_0''";
        return {
          id: `share-${id}`,
          kind: 'A10' as const,
          title: { en: `The share of $${scenario.symbols[id]}$`, de: `Der Anteil von $${scenario.symbols[id]}$` },
          question: {
            en: `Replace $${scenario.symbols[other.id]}$ by a wire. What voltage $${symbol}$ does $${scenario.symbols[id]}$ alone produce between A and B, with the load off?`,
            de: `Ersetze $${scenario.symbols[other.id]}$ durch einen Draht. Welche Spannung $${symbol}$ erzeugt $${scenario.symbols[id]}$ allein zwischen A und B, ohne Last?`,
          },
          check: sourceCheck('voltage', at, network, [{ part: other.id, bridge: true }]),
          placeholder: PLACEHOLDER.voltage,
          after: ['model'],
          cards: ['superposition'],
          hints: [
            { text: { en: 'What is left with the other source a wire?', de: 'Was bleibt übrig, wenn die andere Quelle ein Draht ist?' }, card: 'superposition' },
            { text: { en: 'A divider of the two cables.', de: 'Ein Teiler aus den beiden Kabeln.' }, card: 'series' },
            { text: { en: k === 0 ? "$U_0' = U_1 \\cdot \\frac{R_2}{R_1 + R_2}$" : "$U_0'' = U_2 \\cdot \\frac{R_1}{R_1 + R_2}$", de: k === 0 ? "$U_0' = U_1 \\cdot \\frac{R_2}{R_1 + R_2}$" : "$U_0'' = U_2 \\cdot \\frac{R_1}{R_1 + R_2}$" } },
          ],
          solution: { en: k === 0 ? "$U_0' = U_1 \\cdot \\frac{R_2}{R_1 + R_2}$" : "$U_0'' = U_2 \\cdot \\frac{R_1}{R_1 + R_2}$", de: k === 0 ? "$U_0' = U_1 \\cdot \\frac{R_2}{R_1 + R_2}$" : "$U_0'' = U_2 \\cdot \\frac{R_1}{R_1 + R_2}$" },
        };
      })
    : [];
  if (scenario.second) first.after = shares.map((s) => s.id);

  const otherLoad = significant(v[LOAD] * 2, 12);
  // The sub-tasks as on paper, each under its part.
  const tasks: Localized[] = [
    { en: 'Say what can replace the network, seen from A and B.', de: 'Geben Sie an, was das Netz, von A und B aus gesehen, ersetzen kann.' },
    norton
      ? { en: 'Calculate $I_k$ and $R_i$ of the equivalent current source, and the current through the load.', de: 'Berechnen Sie $I_k$ und $R_i$ der Ersatzstromquelle und den Strom durch die Last.' }
      : { en: 'Calculate $U_0$ and $R_i$ of the equivalent voltage source, and the current through the load.', de: 'Berechnen Sie $U_0$ und $R_i$ der Ersatzspannungsquelle und den Strom durch die Last.' },
  ];
  const sheet: Worksheet = {
    id: 'thevenin',
    family: 'B12',
    title: { en: 'Equivalent source and superposition', de: 'Ersatzquelle und Überlagerung' },
    intro: INTRO,
    scenario: { en: `${scenario.setting.en} ${listed('en')}.`, de: `${scenario.setting.de} ${listed('de')}.` },
    figure: {
      kind: 'circuit',
      circuit: elements,
      frames: [
        { id: 'network', label: scenario.network, members: network, terminals: ends, closed: false },
        { id: 'load', label: scenario.load, members: [LOAD], terminals: [], closed: false },
      ],
      frameCards: { network: norton ? 'norton' : 'thevenin', load: 'ohm' },
      caption: CAPTION,
    },
    parts: [
      {
        title: { en: 'a) Seen from A and B', de: 'a) Von A und B aus gesehen' },
        task: tasks[0],
        stations: [
          givenStation(
            ids.map((id) => {
              const amount = id === 'Iq' ? amperes(v[id]) : id.startsWith('U') ? volts(v[id]) : ohms(v[id]);
              return { id, symbol: scenario.symbols[id], value: writer({ x: amount })((w) => w.x, (w) => w.x) };
            }),
          ),
          askedStation([
            norton ? { id: 'Ik', symbol: 'I_k', names: ['I_k', 'I_K'] } : { id: 'U0', symbol: 'U_0', names: ['U_0', 'U_q'] },
            { id: 'Ri', symbol: 'R_i' },
            { id: 'IL', symbol: 'I_L' },
          ]),
          modelStation(random),
        ],
      },
      {
        title: norton ? { en: 'b) The equivalent current source', de: 'b) Die Ersatzstromquelle' } : { en: 'b) The equivalent voltage source', de: 'b) Die Ersatzspannungsquelle' },
        task: tasks[1],
        stations: [...shares, first, equation, resistance, load, ownStation(['model'])],
      },
      { title: { en: 'c) The method', de: 'c) Das Verfahren' }, stations: [orderStation(random, scenario, given)] },
    ],
    further: [
      {
        id: 'other-load',
        kind: 'A22',
        title: { en: 'Another load', de: 'Eine andere Last' },
        question: writer({ r: ohms(otherLoad) })(
          (w) => `The load is swapped for one of $${w.r}$. Which current flows through it now?`,
          (w) => `Die Last wird gegen eine mit $${w.r}$ getauscht. Welcher Strom fließt jetzt durch sie?`,
        ),
        check: { type: 'value', part: LOAD, quantity: 'current', changes: [{ part: LOAD, set: { r: engine(ohms(otherLoad)) } }] },
        placeholder: PLACEHOLDER.current,
        after: ['load'],
        cards: ['thevenin'],
        hints: [
          { text: { en: 'Does the equivalent source change when the load does?', de: 'Ändert sich die Ersatzquelle, wenn sich die Last ändert?' } },
          { text: { en: 'No: $U_0$ and $R_i$ belong to the network. Only $R_L$ is new.', de: 'Nein: $U_0$ und $R_i$ gehören zum Netz. Nur $R_L$ ist neu.' }, card: 'thevenin' },
          { text: { en: '$I_L = \\frac{U_0}{R_i + R_L}$ with the new $R_L$.', de: '$I_L = \\frac{U_0}{R_i + R_L}$ mit dem neuen $R_L$.' } },
        ],
        solution: { en: '$I_L = \\frac{U_0}{R_i + R_L}$, the equivalent source as before.', de: '$I_L = \\frac{U_0}{R_i + R_L}$, mit der Ersatzquelle wie vorher.' },
      },
    ],
    cards: [THEVENIN_CARD, NORTON_CARD, SUPERPOSITION_CARD, SERIES_CARD, PARALLEL_CARD, OHM, QUANTITIES],
  };
  return sheet;
}

export const THEVENIN: WorksheetGenerator = {
  id: 'thevenin',
  family: 'B12',
  title: { en: 'Equivalent source and superposition', de: 'Ersatzquelle und Überlagerung' },
  summary: { en: 'Replace a whole network by one source and a resistor, or solve it source by source.', de: 'Ein ganzes Netz durch eine Quelle und einen Widerstand ersetzen, oder es Quelle für Quelle lösen.' },
  given: GIVEN,
  make: makeThevenin,
};
