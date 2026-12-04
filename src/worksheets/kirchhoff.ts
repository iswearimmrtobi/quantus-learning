import type { EditorElement } from '@quantus/circuit/model';
import { ladder, part, series } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, engine, ohms, resistor, significant, stepped, volts } from '../generate/values';
import type { Localized } from '../texts';
import type { InfoCard, Named, Station, Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { ARROWS_CARD, LOOP_CARD, OHM, QUANTITIES } from './cards';
import { askedStation, givenStation, INTRO, ownStation, PLACEHOLDER, type Given } from './common';
import { capital, writer } from './text';
import { CORE_LABELS, CORES } from './line';

/**
 * B10 Kirchhoff's rules: two sources with their internal resistances feed one load side by side,
 * as when a car is jump-started, a solar panel charges a battery while a pump runs, or two
 * chargers share a load. The learner marks the junctions, draws the loops and the reference
 * arrows, sets the signs of the rules in them, then calculates. The task gives both sources and
 * the load, or the first source, the load and the voltage measured across it.
 */

interface Range {
  min: number;
  max: number;
}

interface Source {
  name: Localized;
  /** Its German article, and the pronoun for it: a battery is `die`, a solar panel `das`. */
  neuter?: boolean;
  /** Source voltage, volts, in steps of `step`. */
  u: Range & { step: number };
  /** Internal resistance, ohms, E12. */
  r: Range;
}

export interface Scenario {
  id: string;
  setting: Localized;
  sources: [Source, Source];
  load: { name: Localized; r: Range };
}

const source = (en: string, de: string, u: [number, number, number], r: [number, number], neuter = false): Source => ({
  name: { en, de },
  ...(neuter ? { neuter } : {}),
  u: { min: u[0], max: u[1], step: u[2] },
  r: { min: r[0], max: r[1] },
});

/** A source in German with its article, `die Batterie`, `das Solarmodul`. */
const the = (s: Source) => `${s.neuter ? 'das' : 'die'} ${s.name.de}`;

export const SCENARIOS: Scenario[] = [
  {
    id: 'jump-start',
    setting: {
      en: 'A car with a flat battery is jump-started: jump leads join its battery to the charged battery of another car. The lights of the flat car are on.',
      de: 'Ein Auto mit leerer Batterie bekommt Starthilfe: Überbrückungskabel verbinden seine Batterie mit der geladenen Batterie eines anderen Autos. Das Licht des liegengebliebenen Autos ist an.',
    },
    sources: [source('charged battery', 'geladene Batterie', [12.6, 12.8, 0.1], [0.01, 0.02]), source('flat battery', 'leere Batterie', [11.6, 12.0, 0.1], [0.022, 0.047])],
    load: { name: { en: 'lights', de: 'Licht' }, r: { min: 1, max: 2.2 } },
  },
  {
    id: 'solar',
    setting: {
      en: 'On an allotment a solar panel charges a battery while a water pump runs from both.',
      de: 'Im Schrebergarten lädt ein Solarmodul eine Batterie, während eine Wasserpumpe an beiden läuft.',
    },
    sources: [source('solar panel', 'Solarmodul', [18, 21, 0.5], [2.2, 4.7], true), source('battery', 'Batterie', [12.2, 12.8, 0.1], [0.1, 0.33])],
    load: { name: { en: 'pump', de: 'Pumpe' }, r: { min: 3.3, max: 8.2 } },
  },
  {
    id: 'chargers',
    setting: {
      en: 'Two USB power supplies are joined to feed a long LED strip together.',
      de: 'Zwei USB-Netzteile werden zusammengeschaltet, um gemeinsam eine lange LED-Leiste zu versorgen.',
    },
    sources: [source('power supply 1', 'Netzteil 1', [5.0, 5.2, 0.05], [0.15, 0.47], true), source('power supply 2', 'Netzteil 2', [4.85, 5.05, 0.05], [0.22, 0.68], true)],
    load: { name: { en: 'LED strip', de: 'LED-Leiste' }, r: { min: 2.2, max: 4.7 } },
  },
  {
    id: 'camper',
    setting: {
      en: 'In a camper two batteries of different charge are wired in parallel; the fridge runs from them.',
      de: 'Im Wohnmobil sind zwei unterschiedlich geladene Batterien parallel geschaltet; der Kühlschrank läuft an ihnen.',
    },
    sources: [source('battery 1', 'Batterie 1', [12.6, 12.9, 0.1], [0.022, 0.047]), source('battery 2', 'Batterie 2', [12.0, 12.4, 0.1], [0.033, 0.082])],
    load: { name: { en: 'fridge', de: 'Kühlschrank' }, r: { min: 2.7, max: 4.7 } },
  },
  {
    id: 'motorhome',
    setting: {
      en: 'On a motorhome a solar panel on the roof charges the leisure battery while the fridge runs from both.',
      de: 'Auf einem Wohnmobil lädt ein Solarmodul auf dem Dach die Bordbatterie, während der Kühlschrank an beiden läuft.',
    },
    sources: [source('solar panel', 'Solarmodul', [18, 21, 0.5], [2.2, 4.7], true), source('leisure battery', 'Bordbatterie', [12.6, 12.8, 0.1], [0.01, 0.047])],
    load: { name: { en: 'fridge', de: 'Kühlschrank' }, r: { min: 2.7, max: 4.7 } },
  },
];

/** What the task gives: both sources and the load, or the first source, the load and the voltage across it. */
export const GIVEN: Variant[] = [
  { id: 'sources', label: { en: 'Both sources and the load', de: 'Beide Quellen und der Verbraucher' } },
  { id: 'terminal', label: { en: 'One source, the load and its voltage', de: 'Eine Quelle, der Verbraucher und seine Spannung' } },
];

/**
 * The values drawn: the sources' voltages and internal resistances, the load, and the voltage
 * across the load (the node voltage of the top rail against the bottom one). With `terminal`
 * given, that voltage is a reading of three digits and the second source's voltage is what makes
 * it so, as an exact fraction.
 */
export interface Drawn {
  u1: number;
  r1: number;
  /** As the engine reads it: a decimal, or a fraction for `terminal`. */
  u2: string;
  /** Approximately, for the checks of the draw. */
  u2Value: number;
  r2: number;
  r3: number;
  /** The load's resistance as Quantus reads it (from a rating), where it is not `r3` written out. */
  r3Exact?: string;
  /** The cable the load hangs on: each core's resistance, ohms, and as Quantus reads it. */
  cable?: Cable;
  /** Across the load's branch, volts. */
  u: number;
  /** Out of each source's plus terminal, and through the load, amperes. */
  i1: number;
  i2: number;
  i3: number;
}

const SCALE = 1_000_000n;
const scaled = (x: number) => BigInt(Math.round(x * 1_000_000));
const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b));

/** The second source's voltage that puts `u` across the load, exactly: `\frac{p}{q}V`. */
function exactU2(u1: number, r1: number, r2: number, r3: number, u: number): string {
  const [p, a, b, c, q] = [scaled(u), scaled(r1), scaled(r2), scaled(r3), scaled(u1)];
  // U2 = U + R2 (U/R3 − (U1 − U)/R1)
  let numerator = p * c * a + b * (p * a - (q - p) * c);
  let denominator = SCALE * c * a;
  const g = gcd(numerator, denominator);
  [numerator, denominator] = [numerator / g, denominator / g];
  return denominator === 1n ? `${numerator}V` : `\\frac{${numerator}}{${denominator}}V`;
}

/** A cable's core: its resistance, ohms, and as Quantus reads it. */
export interface Cable {
  r: number;
  exact: string;
}

/**
 * Values an exam gives the task from earlier parts: the second source's voltage and internal
 * resistance, the load (as Quantus reads it too), and the cable it hangs on.
 */
export interface KirchhoffPins {
  u2?: number;
  r2?: number;
  r3?: number;
  r3Exact?: string;
  cable?: Cable;
}

export function drawValues(random: Random, scenario: Scenario, given: string, pins: KirchhoffPins = {}): Drawn {
  const [s1, s2] = scenario.sources;
  return drawUntil(
    () => {
      const u1 = stepped(random, s1.u.min, s1.u.max, s1.u.step);
      const drawnU2 = stepped(random, s2.u.min, s2.u.max, s2.u.step);
      let u2Value = pins.u2 ?? drawnU2;
      const drawnR = [resistor(random, s1.r.min, s1.r.max), resistor(random, s2.r.min, s2.r.max), resistor(random, scenario.load.r.min, scenario.load.r.max)];
      const [r1, r2, r3] = [drawnR[0], pins.r2 ?? drawnR[1], pins.r3 ?? drawnR[2]];
      // The load's branch: the load, and the cable's two cores where it hangs on one.
      const branch = r3 + 2 * (pins.cable?.r ?? 0);
      let u = (u1 / r1 + u2Value / r2) / (1 / r1 + 1 / r2 + 1 / branch);
      let u2 = engine(volts(u2Value));
      if (given === 'terminal') {
        u = significant(u, 3);
        u2 = exactU2(u1, r1, r2, branch, u);
        u2Value = u + r2 * (u / branch - (u1 - u) / r1);
      }
      const exact = { ...(pins.r3Exact ? { r3Exact: pins.r3Exact } : {}), ...(pins.cable ? { cable: pins.cable } : {}) };
      return { u1, r1, u2, u2Value, r2, r3, ...exact, u, i1: (u1 - u) / r1, i2: (u2Value - u) / r2, i3: u / branch };
    },
    // Both sources clearly deliver or clearly take current, and the second stays near its range.
    (d) => d.i3 > 0 && Math.abs(d.i1) > 0.05 * d.i3 && Math.abs(d.i2) > 0.05 * d.i3 && d.u2Value > s2.u.min - 0.5 && d.u2Value < s2.u.max + 0.5,
  );
}

/**
 * A source and the load joined by both rails: sources on the left and right, plus at the top, the
 * load between, on its cable's two cores where it hangs on one.
 */
function circuitOf(drawn: Drawn) {
  const load = part({ id: 'R3', kind: 'resistor', r: drawn.r3Exact ?? engine(ohms(drawn.r3)) }, { id: 'load', terminals: ['A', 'B'] });
  const core = (id: string, frame: string) => part({ id, kind: 'resistor', r: drawn.cable!.exact }, { id: frame });
  return ladder([
    series([part({ id: 'V1', kind: 'voltageSource', u: engine(volts(drawn.u1)) }), part({ id: 'R1', kind: 'resistor', r: engine(ohms(drawn.r1)) })], { id: 'source1' }),
    drawn.cable ? series([core(CORES[0], 'out'), load, core(CORES[1], 'back')]) : load,
    series([part({ id: 'V2', kind: 'voltageSource', u: drawn.u2 }), part({ id: 'R2', kind: 'resistor', r: engine(ohms(drawn.r2)) })], { id: 'source2' }),
  ]);
}

const both = (text: string): Localized => ({ en: text, de: text });

/** The marking stations: junctions, loops, arrows, then the signs of a junction rule and a loop rule. */
function marking(random: Random): Station[] {
  // Every other task the current arrows are drawn already, in directions of no meaning.
  const given = random.chance(0.4)
    ? [
        { id: 'R1', forward: random.chance(0.5) },
        { id: 'R3', forward: random.chance(0.5) },
        { id: 'R2', forward: random.chance(0.5) },
      ]
    : undefined;
  return [
    {
      id: 'junctions',
      kind: 'A3',
      title: { en: 'Mark the junctions', de: 'Knoten markieren' },
      question: { en: 'Mark every junction of the circuit (Knoten) with the tool “Junction” above the figure: click it; a second click takes the mark away.', de: 'Markiere jeden Knoten der Schaltung mit dem Werkzeug „Knoten“ über dem Bild: klick ihn an; ein zweiter Klick nimmt die Markierung weg.' },
      check: { type: 'junctions' },
      cards: ['junction'],
      onFigure: true,
      caption: { en: 'Click the points where three or more lines meet.', de: 'Klick die Punkte an, an denen drei oder mehr Leitungen zusammenkommen.' },
      hints: [
        { text: { en: 'Where does a current split up, or come together?', de: 'Wo teilt sich ein Strom auf, oder wo fließt er zusammen?' } },
        { text: { en: 'A junction joins at least three branches. A bend in a wire is none.', de: 'Ein Knoten verbindet mindestens drei Zweige. Ein Knick in einer Leitung ist keiner.' }, card: 'junction' },
        { text: { en: 'Follow the top and the bottom wire: where does each branch join them?', de: 'Folge der oberen und der unteren Leitung: Wo schließt jeder Zweig an?' } },
      ],
      solution: { en: 'The two junctions are where the middle branch meets the top and the bottom wire.', de: 'Die beiden Knoten liegen, wo der mittlere Zweig an die obere und die untere Leitung stößt.' },
    },
    {
      id: 'loops',
      kind: 'A4',
      title: { en: 'Draw the loops', de: 'Maschen einzeichnen' },
      question: {
        en: 'With the tool “Loop” above the figure, draw a circle in a mesh the way the loop turns; a click in the mesh takes it away. Draw as many independent loops as the circuit needs.',
        de: 'Zeichne mit dem Werkzeug „Masche“ über dem Bild einen Kreis in eine Masche, in ihrem Umlaufsinn; ein Klick in die Masche nimmt ihn weg. Zeichne so viele unabhängige Maschen, wie die Schaltung braucht.',
      },
      check: { type: 'loops' },
      cards: ['loop'],
      onFigure: true,
      after: ['junctions'],
      caption: { en: 'Draw a circle in a mesh for its loop.', de: 'Zeichne einen Kreis in eine Masche für ihren Umlauf.' },
      hints: [
        { text: { en: 'How many loop rules do you need besides the junction rules?', de: 'Wie viele Maschenregeln brauchst du neben den Knotenregeln?' } },
        { text: { en: 'Branches − junctions + 1: here three branches and two junctions.', de: 'Zweige − Knoten + 1: hier drei Zweige und zwei Knoten.' }, card: 'loop' },
        { text: { en: 'The two windows of the drawing are independent; the outer loop follows from them.', de: 'Die beiden Fenster der Zeichnung sind unabhängig; der äußere Umlauf folgt aus ihnen.' } },
      ],
      solution: { en: 'One loop in each of the two meshes, turning either way.', de: 'Ein Umlauf in jeder der beiden Maschen, in beliebiger Richtung.' },
    },
    {
      id: 'arrows',
      kind: 'A2',
      title: { en: 'Reference arrows', de: 'Zählpfeile' },
      question: given
        ? {
            en: 'The current arrows are drawn in directions chosen at random. With the tool “Voltage U”, drag along each part to give it a voltage arrow in the consumer system (Verbraucherzählpfeilsystem), and from one terminal of the frame around the load to the other for $U_{\\mathrm{AB}}$. Drawn again the other way, an arrow turns; a click takes it away.',
            de: 'Die Strompfeile sind in zufälligen Richtungen eingezeichnet. Zieh mit dem Werkzeug „Spannung U“ entlang jedes Bauteils, um ihm einen Spannungspfeil im Verbraucherzählpfeilsystem zu geben, und von einer Klemme des Rahmens um den Verbraucher zur anderen für $U_{\\mathrm{AB}}$. Andersherum gezogen dreht sich ein Pfeil um; ein Klick nimmt ihn weg.',
          }
        : {
            en: 'Give every branch a current arrow and every part a voltage arrow, in the consumer system (Verbraucherzählpfeilsystem), and draw $U_{\\mathrm{AB}}$ from one terminal of the frame around the load to the other. Choose the tool above the figure and drag the way the arrow points; drawn again the other way it turns, a click takes it away.',
            de: 'Gib jedem Zweig einen Strompfeil und jedem Bauteil einen Spannungspfeil, im Verbraucherzählpfeilsystem, und zeichne $U_{\\mathrm{AB}}$ von einer Klemme des Rahmens um den Verbraucher zur anderen. Wähle das Werkzeug über dem Bild und zieh in Pfeilrichtung; andersherum gezogen dreht sich der Pfeil um, ein Klick nimmt ihn weg.',
          },
      check: { type: 'arrows', currents: true, voltages: true, system: 'consumer', spans: ['U_{\\mathrm{AB}}'], given },
      cards: ['arrows'],
      onFigure: true,
      after: ['loops'],
      caption: { en: 'Drag along the parts to draw arrows.', de: 'Zieh entlang der Bauteile, um Pfeile zu zeichnen.' },
      hints: [
        { text: { en: 'Does the direction of a current arrow have to be the real one?', de: 'Muss die Richtung eines Strompfeils die wirkliche sein?' } },
        {
          text: {
            en: 'No: any direction will do, the sign of the result shows the real one. One branch, one current: its arrows must agree.',
            de: 'Nein: Jede Richtung geht, das Vorzeichen des Ergebnisses zeigt die wirkliche. Ein Zweig, ein Strom: Seine Pfeile müssen übereinstimmen.',
          },
          card: 'arrows',
        },
        {
          text: {
            en: 'Consumer system: at a resistor the voltage arrow points with the current arrow, at a source against it.',
            de: 'Verbraucherzählpfeilsystem: Am Widerstand zeigt der Spannungspfeil mit dem Strompfeil, an der Quelle gegen ihn.',
          },
          card: 'arrows',
        },
      ],
      solution: {
        en: 'At each resistor the voltage arrow points with its current arrow, at each source against it.',
        de: 'An jedem Widerstand zeigt der Spannungspfeil mit seinem Strompfeil, an jeder Quelle gegen ihn.',
      },
    },
    {
      id: 'junction-signs',
      kind: 'A8',
      title: { en: 'Signs in the junction rule', de: 'Vorzeichen in der Knotenregel' },
      question: {
        en: 'The junction rule at the top junction, in your current arrows: a current flowing in counts $+$, one flowing out $-$. Set the signs.',
        de: 'Die Knotenregel am oberen Knoten, in deinen Strompfeilen: ein zufließender Strom zählt $+$, ein abfließender $-$. Setze die Vorzeichen.',
      },
      check: { type: 'signs', rule: 'junction', index: 0 },
      cards: ['junction'],
      after: ['arrows', 'junctions'],
      hints: [
        { text: { en: 'Look at the top junction: which of your arrows point towards it?', de: 'Sieh dir den oberen Knoten an: Welche deiner Pfeile zeigen auf ihn zu?' } },
        { text: { en: 'An arrow in a branch says which way its current is counted, all along the branch.', de: 'Ein Pfeil in einem Zweig sagt, in welche Richtung sein Strom gezählt wird, den ganzen Zweig entlang.' }, card: 'junction' },
        { text: { en: 'Into the junction: $+$; out of it: $-$; the sum is zero.', de: 'Zum Knoten hin: $+$; von ihm weg: $-$; die Summe ist null.' } },
      ],
      solution: { en: 'In your arrows the rule reads:', de: 'In deinen Pfeilen lautet die Regel:' },
    },
    {
      id: 'loop-signs',
      kind: 'A8',
      title: { en: 'Signs in a loop rule', de: 'Vorzeichen in einer Maschenregel' },
      question: {
        en: 'The loop rule of your first loop $M_1$, in your voltage arrows: a voltage whose arrow points along the loop counts $+$, one against it $-$. Set the signs.',
        de: 'Die Maschenregel deines ersten Umlaufs $M_1$, in deinen Spannungspfeilen: eine Spannung, deren Pfeil mit dem Umlauf zeigt, zählt $+$, eine dagegen $-$. Setze die Vorzeichen.',
      },
      check: { type: 'signs', rule: 'loop', index: 0 },
      cards: ['loop'],
      after: ['arrows'],
      hints: [
        { text: { en: 'Go round the loop in the direction of its arrow. Which voltage arrows do you meet head on?', de: 'Geh in Richtung seines Pfeils um die Masche. Welchen Spannungspfeilen kommst du entgegen?' } },
        { text: { en: 'Along the loop: $+$; against it: $-$.', de: 'Mit dem Umlauf: $+$; gegen ihn: $-$.' }, card: 'loop' },
        { text: { en: 'Start anywhere; the sum around the whole loop is zero.', de: 'Fang irgendwo an; die Summe über den ganzen Umlauf ist null.' } },
      ],
      solution: { en: 'In your arrows the rule reads:', de: 'In deinen Pfeilen lautet die Regel:' },
    },
    {
      id: 'loop-equation',
      kind: 'A9',
      title: { en: 'Write a loop rule', de: 'Eine Maschenregel aufschreiben' },
      question: {
        en: 'Write the loop rule of your other loop, or of the outer one, as an equation. Put Ohm’s law in where you like: $R_1 I_1$ for $U_{R1}$.',
        de: 'Schreibe die Maschenregel deines anderen Umlaufs oder des äußeren als Gleichung auf. Setze das ohmsche Gesetz ein, wo du willst: $R_1 I_1$ für $U_{R1}$.',
      },
      check: { type: 'equation', rules: ['loop'] },
      placeholder: 'U_{q2} = R_2 I_2 + R_3 I_3',
      cards: ['loop'],
      after: ['loop-signs'],
      hints: [
        { text: { en: 'Pick a loop and a direction to go round it; start at any part.', de: 'Wähle eine Masche und eine Umlaufrichtung; fang bei irgendeinem Bauteil an.' } },
        { text: { en: 'A voltage whose arrow points along the loop counts $+$, against it $-$; all together give zero.', de: 'Eine Spannung, deren Pfeil mit dem Umlauf zeigt, zählt $+$, dagegen $-$; zusammen ergeben alle null.' }, card: 'loop' },
        { text: { en: 'At a resistor, $U = R I$ with the current of its branch; the sign follows your arrows.', de: 'Am Widerstand ist $U = R I$ mit dem Strom seines Zweigs; das Vorzeichen folgt deinen Pfeilen.' }, card: 'ohm' },
      ],
      solution: { en: 'One loop rule in your arrows:', de: 'Eine Maschenregel in deinen Pfeilen:' },
    },
  ];
}

/** U, I, P of every resistor, then the power balance (A12, A13), once the currents are worked out. */
function balance(after: string[]): Station[] {
  return [
    {
      id: 'table',
      kind: 'A12',
      title: { en: 'Fill in the table', de: 'Tabelle ausfüllen' },
      question: {
        en: 'Give voltage, current and power of each resistor, as magnitudes.',
        de: 'Gib Spannung, Strom und Leistung jedes Widerstands an, jeweils dem Betrag nach.',
      },
      check: {
        type: 'table',
        rows: ['R1', 'R2', 'R3'].map((part) => ({ part, symbol: `R_${part.slice(1)}` })),
        quantities: ['voltage', 'current', 'power'],
      },
      cards: ['ohm'],
      after,
      hints: [
        { text: { en: 'You know every current now. What follows at each resistor?', de: 'Jetzt kennst du jeden Strom. Was folgt daraus an jedem Widerstand?' } },
        { text: { en: 'Ohm’s law gives the voltage, $P = U I$ the power.', de: 'Das ohmsche Gesetz liefert die Spannung, $P = U I$ die Leistung.' }, card: 'ohm' },
        { text: both('$U = R I$, $P = U I = R I^2$') },
      ],
      solution: { en: 'Resistor by resistor:', de: 'Widerstand für Widerstand:' },
    },
    {
      id: 'balance',
      kind: 'A13',
      title: { en: 'Power balance', de: 'Leistungsbilanz' },
      question: {
        en: 'Show that the power the sources deliver equals the power absorbed. A source being charged counts either as delivering negative power, or among what absorbs power.',
        de: 'Zeige, dass die von den Quellen abgegebene Leistung gleich der aufgenommenen ist. Eine Quelle, die geladen wird, zählt entweder mit negativer abgegebener Leistung oder bei dem, was Leistung aufnimmt.',
      },
      check: { type: 'balance' },
      cards: ['arrows'],
      after: ['table'],
      hints: [
        { text: { en: 'Where does power come from, and where does it go?', de: 'Woher kommt Leistung, und wohin geht sie?' } },
        { text: { en: 'A source gives $U_q I$ when the current leaves its plus terminal; the resistors absorb what the table says.', de: 'Eine Quelle gibt $U_q I$ ab, wenn der Strom ihren Pluspol verlässt; die Widerstände nehmen auf, was die Tabelle sagt.' }, card: 'arrows' },
        { text: both('$U_{q1} I_1 + U_{q2} I_2 = P_{R1} + P_{R2} + P_{R3}$') },
      ],
      solution: { en: 'Both sides of the balance:', de: 'Beide Seiten der Bilanz:' },
    },
  ];
}

export function makeKirchhoff(random: Random, given: string): Worksheet {
  const scenario = random.pick(SCENARIOS);
  return kirchhoffSheet(random, given, scenario, drawValues(random, scenario, given));
}

/**
 * The worksheet of `scenario` with the values `drawn` drawn for it, as an exam part takes it too.
 * `from`: the letters of the exam's parts the second source's internal resistance $R_2$ was worked
 * out in, and the load $R_3$ (with its cable, where it hangs on one) comes from; the text then names
 * them, not their values.
 */
export function kirchhoffSheet(random: Random, given: string, scenario: Scenario, drawn: Drawn, from?: { source: string; load: string }): Worksheet {
  const circuit = circuitOf(drawn);
  const [s1, s2] = scenario.sources;
  const say = writer({ u1: volts(drawn.u1), r1: ohms(drawn.r1), u2: volts(drawn.u2Value), r2: ohms(drawn.r2), r3: ohms(drawn.r3), u: volts(drawn.u) });
  const terminal = given === 'terminal';
  const first = say(
    (v) => `The ${s1.name.en} has $U_{q1} = ${v.u1}$ and an internal resistance $R_1 = ${v.r1}$`,
    (v) => `${capital(the(s1))} hat $U_{q1} = ${v.u1}$ und einen Innenwiderstand $R_1 = ${v.r1}$`,
  );
  const second = from
    ? say(
        (v) =>
          `, the ${s2.name.en} $U_{q2} = ${v.u2}$ with its internal resistance $R_2$ from ${from.source}); the ${scenario.load.name.en} is $R_3$ from ${from.load})${drawn.cable ? ', on its cable from there' : ''}.`,
        (v) =>
          `, ${the(s2)} $U_{q2} = ${v.u2}$ mit ${s2.neuter ? 'seinem' : 'ihrem'} Innenwiderstand $R_2$ aus ${from.source}); der Verbraucher (${scenario.load.name.de}) ist $R_3$ aus ${from.load})${drawn.cable ? ', an seinem Kabel von dort' : ''}.`,
      )
    : terminal
    ? say(
        (v) => `, the ${s2.name.en} an internal resistance $R_2 = ${v.r2}$, the ${scenario.load.name.en} $R_3 = ${v.r3}$. A voltmeter across the ${scenario.load.name.en} shows $U_{\\mathrm{AB}} = ${v.u}$.`,
        (v) => `, ${the(s2)} einen Innenwiderstand $R_2 = ${v.r2}$, der Verbraucher (${scenario.load.name.de}) $R_3 = ${v.r3}$. Ein Spannungsmesser am Verbraucher zeigt $U_{\\mathrm{AB}} = ${v.u}$.`,
      )
    : say(
        (v) => `, the ${s2.name.en} $U_{q2} = ${v.u2}$ and $R_2 = ${v.r2}$; the ${scenario.load.name.en} is $R_3 = ${v.r3}$.`,
        (v) => `, ${the(s2)} $U_{q2} = ${v.u2}$ und $R_2 = ${v.r2}$; der Verbraucher (${scenario.load.name.de}) ist $R_3 = ${v.r3}$.`,
      );
  const text: Localized = { en: `${scenario.setting.en} ${first.en}${second.en}`, de: `${scenario.setting.de} ${first.de}${second.de}` };
  const delivers = drawn.i2 > 0;
  // The second source in German, by its gender: `sie` for a battery, `es` for a power supply.
  const it = s2.neuter ? { Sie: 'Es', sie: 'es', ihrem: 'seinem', ihren: 'seinen' } : { Sie: 'Sie', sie: 'sie', ihrem: 'ihrem', ihren: 'ihren' };
  // A5: the sources, their internal resistances and the load, the voltage measured; A28: what part c) asks.
  const value = (key: 'u1' | 'r1' | 'u2' | 'r2' | 'r3' | 'u') => say((v) => v[key], (v) => v[key]);
  const values: Given[] = [
    { id: 'Uq1', symbol: 'U_{q1}', value: value('u1') },
    { id: 'R1', symbol: 'R_1', value: value('r1') },
    ...(terminal ? [] : [{ id: 'Uq2', symbol: 'U_{q2}', value: value('u2') }]),
    ...(from ? [] : [{ id: 'R2', symbol: 'R_2', value: value('r2') }, { id: 'R3', symbol: 'R_3', value: value('r3') }]),
    ...(terminal ? [{ id: 'UAB', symbol: 'U_{\\mathrm{AB}}', names: ['U_{\\mathrm{AB}}', 'U_3'], value: value('u') }] : []),
  ];
  const asked: Named[] = terminal
    ? [
        { id: 'Uq2', symbol: 'U_{q2}' },
        { id: 'I1', symbol: 'I_1' },
      ]
    : [
        { id: 'I3', symbol: 'I_3' },
        { id: 'I2', symbol: 'I_2' },
      ];
  const marks = marking(random);
  const plain = writer({ i2: amperes(significant(Math.abs(drawn.i2), 2)) });

  const calculations: Station[] = terminal
    ? [
        {
          id: 'source-voltage',
          kind: 'A10',
          title: { en: 'Source voltage $U_{q2}$', de: 'Quellenspannung $U_{q2}$' },
          question: { en: `What source voltage does the ${s2.name.en} have?`, de: `Welche Quellenspannung hat ${the(s2)}?` },
          check: { type: 'value', part: 'V2', quantity: 'voltage' },
          placeholder: PLACEHOLDER.voltage,
          after: ['loop-signs'],
          cards: ['loop', 'junction'],
          hints: [
            { text: { en: 'With $U_{\\mathrm{AB}}$ known, what do you know of each branch?', de: 'Mit $U_{\\mathrm{AB}}$ bekannt: Was weißt du über jeden Zweig?' } },
            { text: { en: 'The load current is $\\frac{U_{\\mathrm{AB}}}{R_3}$, the first source’s from its own loop.', de: 'Der Laststrom ist $\\frac{U_{\\mathrm{AB}}}{R_3}$, der der ersten Quelle folgt aus ihrer eigenen Masche.' }, card: 'loop' },
            { text: both('$I_1 = \\frac{U_{q1} - U_{\\mathrm{AB}}}{R_1}$, $I_2 = I_3 - I_1$, $U_{q2} = U_{\\mathrm{AB}} + R_2 I_2$') },
          ],
          solution: both('$U_{q2} = U_{\\mathrm{AB}} + R_2 \\left(\\frac{U_{\\mathrm{AB}}}{R_3} - \\frac{U_{q1} - U_{\\mathrm{AB}}}{R_1}\\right)$'),
        },
        {
          id: 'source-current',
          kind: 'A10',
          title: { en: 'Current of the first source', de: 'Strom der ersten Quelle' },
          question: { en: `What current flows through the ${s1.name.en}?`, de: `Welcher Strom fließt durch ${the(s1)}?` },
          check: { type: 'value', part: 'R1', quantity: 'current' },
          placeholder: PLACEHOLDER.current,
          after: ['loop-signs'],
          cards: ['loop'],
          hints: [
            { text: { en: 'What voltage is across $R_1$?', de: 'Welche Spannung liegt an $R_1$?' } },
            { text: { en: 'The loop through the first source and the load: $U_{q1} = U_{R1} + U_{\\mathrm{AB}}$.', de: 'Die Masche durch die erste Quelle und den Verbraucher: $U_{q1} = U_{R1} + U_{\\mathrm{AB}}$.' }, card: 'loop' },
            { text: both('$I_1 = \\frac{U_{q1} - U_{\\mathrm{AB}}}{R_1}$'), card: 'ohm' },
          ],
          solution: both('$I_1 = \\frac{U_{q1} - U_{\\mathrm{AB}}}{R_1}$'),
        },
      ]
    : [
        {
          id: 'load-current',
          kind: 'A10',
          title: { en: 'Current through the load', de: 'Strom durch den Verbraucher' },
          question: { en: `What current flows through the ${scenario.load.name.en} $R_3$?`, de: `Welcher Strom fließt durch den Verbraucher (${scenario.load.name.de}) $R_3$?` },
          check: { type: 'value', part: 'R3', quantity: 'current' },
          placeholder: PLACEHOLDER.current,
          after: ['loop-signs'],
          cards: ['loop', 'junction'],
          hints: [
            { text: { en: 'Three unknown currents: how many equations do you need?', de: 'Drei unbekannte Ströme: Wie viele Gleichungen brauchst du?' } },
            { text: { en: 'One junction rule and two loop rules; put Ohm’s law into the loop rules.', de: 'Eine Knotenregel und zwei Maschenregeln; setze das ohmsche Gesetz in die Maschenregeln ein.' }, card: 'loop' },
            {
              text: {
                en: 'Or with the voltage across the load: $\\frac{U_{q1} - U}{R_1} + \\frac{U_{q2} - U}{R_2} = \\frac{U}{R_3}$.',
                de: 'Oder mit der Spannung am Verbraucher: $\\frac{U_{q1} - U}{R_1} + \\frac{U_{q2} - U}{R_2} = \\frac{U}{R_3}$.',
              },
            },
          ],
          solution: {
            en: '$I_3 = \\frac{U}{R_3}$ with $U = \\frac{U_{q1}/R_1 + U_{q2}/R_2}{1/R_1 + 1/R_2 + 1/R_3}$',
            de: '$I_3 = \\frac{U}{R_3}$ mit $U = \\frac{U_{q1}/R_1 + U_{q2}/R_2}{1/R_1 + 1/R_2 + 1/R_3}$',
          },
        },
        {
          id: 'source-current',
          kind: 'A10',
          title: { en: 'Current of the second source', de: 'Strom der zweiten Quelle' },
          question: { en: `What current flows through the ${s2.name.en}?`, de: `Welcher Strom fließt durch ${the(s2)}?` },
          check: { type: 'value', part: 'R2', quantity: 'current' },
          placeholder: PLACEHOLDER.current,
          after: ['load-current'],
          cards: ['loop'],
          hints: [
            { text: { en: 'You know the voltage across the load now.', de: 'Die Spannung am Verbraucher kennst du jetzt.' } },
            { text: { en: 'The loop through the second source and the load gives the voltage across $R_2$.', de: 'Die Masche durch die zweite Quelle und den Verbraucher liefert die Spannung an $R_2$.' }, card: 'loop' },
            { text: both('$I_2 = \\frac{U_{q2} - R_3 I_3}{R_2}$'), card: 'ohm' },
          ],
          solution: both('$I_2 = \\frac{U_{q2} - R_3 I_3}{R_2}$'),
        },
      ];

  // The sub-tasks as on paper, each under its part.
  const tasks: Localized[] = [
    { en: 'Mark the junctions and the loops, and draw the reference arrows.', de: 'Markieren Sie die Knoten und die Maschen, und zeichnen Sie die Zählpfeile ein.' },
    { en: 'Set up the junction and loop rules.', de: 'Stellen Sie die Knoten- und Maschenregeln auf.' },
    terminal
      ? { en: 'Calculate the source voltage of the second source and the current of the first.', de: 'Berechnen Sie die Quellenspannung der zweiten Quelle und den Strom der ersten.' }
      : { en: 'Calculate the current through the load and through the second source.', de: 'Berechnen Sie den Strom durch den Verbraucher und durch die zweite Quelle.' },
    { en: 'Give U, I and P of each resistor, and draw up the power balance.', de: 'Geben Sie U, I und P jedes Widerstands an, und stellen Sie die Leistungsbilanz auf.' },
  ];
  return {
    id: 'kirchhoff-rules',
    family: 'B10',
    title: { en: "Kirchhoff's rules", de: 'Kirchhoffsche Regeln' },
    intro: INTRO,
    scenario: text,
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      // What the text leaves to work out: the second source's voltage from U_AB, the load from an earlier part.
      ...(terminal || from ? { open: [...(terminal ? ['V2'] : []), ...(from ? ['R3'] : [])] } : {}),
      frames: [
        { ...circuit.frames.find((f) => f.id === 'source1')!, label: capitalized(s1.name) },
        { ...circuit.frames.find((f) => f.id === 'load')!, label: capitalized(scenario.load.name) },
        { ...circuit.frames.find((f) => f.id === 'source2')!, label: capitalized(s2.name) },
        ...(drawn.cable ? (['out', 'back'] as const).map((id) => ({ ...circuit.frames.find((f) => f.id === id)!, label: CORE_LABELS[id] })) : []),
      ],
      frameCards: { source1: 'arrows', load: 'arrows', source2: 'arrows' },
      caption: { en: 'Tap the label of a frame to see what it stands for.', de: 'Tippe auf die Beschriftung eines Rahmens, um zu sehen, wofür er steht.' },
    },
    parts: [
      { title: { en: 'a) Junctions, loops and arrows', de: 'a) Knoten, Maschen und Pfeile' }, task: tasks[0], stations: [givenStation(values), askedStation(asked), ...marks.slice(0, 3)] },
      { title: { en: 'b) The rules', de: 'b) Die Regeln' }, task: tasks[1], stations: marks.slice(3) },
      { title: { en: 'c) Calculation', de: 'c) Berechnung' }, task: tasks[2], stations: [...calculations, ownStation(['loop-signs'])] },
      { title: { en: 'd) Table and power balance', de: 'd) Tabelle und Leistungsbilanz' }, task: tasks[3], stations: balance(calculations.map((c) => c.id)) },
    ],
    further: [
      {
        id: 'charging',
        kind: 'A22',
        title: { en: `Does the ${s2.name.en} deliver?`, de: `Liefert ${the(s2)}?` },
        question: { en: `Does the ${s2.name.en} deliver current to the circuit, or is it being charged?`, de: `Gibt ${the(s2)} Strom an die Schaltung ab, oder wird ${it.sie} geladen?` },
        check: {
          type: 'choice',
          options: [
            {
              id: 'delivers',
              text: { en: 'It delivers: the current leaves it at its plus terminal.', de: `${it.Sie} liefert: Der Strom verlässt ${it.sie} an ${it.ihrem} Pluspol.` },
              right: delivers,
              ...(delivers ? {} : { why: plain((v) => `About $${v.i2}$ flow into its plus terminal: it is charged.`, (v) => `Etwa $${v.i2}$ fließen in ${it.ihren} Pluspol hinein: ${it.Sie} wird geladen.`) }),
            },
            {
              id: 'charged',
              text: { en: 'It is charged: the current enters it at its plus terminal.', de: `${it.Sie} wird geladen: Der Strom tritt an ${it.ihrem} Pluspol ein.` },
              right: !delivers,
              ...(!delivers ? {} : { why: plain((v) => `About $${v.i2}$ leave its plus terminal: it delivers.`, (v) => `Etwa $${v.i2}$ verlassen ${it.ihren} Pluspol: ${it.Sie} liefert.`) }),
            },
          ],
        },
        after: [terminal ? 'source-voltage' : 'source-current'],
        cards: ['arrows'],
        hints: [
          { text: { en: 'What does the sign of your current through the source say?', de: 'Was sagt das Vorzeichen deines Stroms durch die Quelle?' } },
          { text: { en: 'Compare its direction with your arrow: positive means it flows as drawn.', de: 'Vergleiche seine Richtung mit deinem Pfeil: positiv heißt, er fließt wie gezeichnet.' }, card: 'arrows' },
          { text: { en: 'A source delivers when the current leaves it at the plus terminal.', de: 'Eine Quelle liefert, wenn der Strom sie am Pluspol verlässt.' } },
        ],
        solution: delivers
          ? { en: 'The current leaves it at its plus terminal: it delivers.', de: `Der Strom verlässt ${it.sie} am Pluspol: ${it.Sie} liefert.` }
          : { en: 'The current enters it at its plus terminal: it is charged.', de: `Der Strom tritt am Pluspol ein: ${it.Sie} wird geladen.` },
      },
    ],
    cards: CARDS,
  };
}

/** The scenario's name as a frame's label: “Charged battery”. */
const capitalized = (name: Localized): Localized => ({ en: name.en.charAt(0).toUpperCase() + name.en.slice(1), de: name.de.charAt(0).toUpperCase() + name.de.slice(1) });

/** A source feeding two resistors in parallel, for the card on the junction rule. */
const JUNCTION: EditorElement[] = [
  { id: 'V1', kind: 'voltageSource', u: '12V', x: 100, y: 200, rotation: 0 },
  { id: 'R1', kind: 'resistor', r: '100\\Omega', x: 200, y: 80, rotation: 0 },
  { id: 'R2', kind: 'resistor', r: '200\\Omega', x: 200, y: 140, rotation: 0 },
  { id: 'W1', kind: 'wire', x: 60, y: 200, x2: 60, y2: 80, rotation: 0 },
  { id: 'W2', kind: 'wire', x: 60, y: 80, x2: 160, y2: 80, rotation: 0 },
  { id: 'W3', kind: 'wire', x: 160, y: 80, x2: 160, y2: 140, rotation: 0 },
  { id: 'W4', kind: 'wire', x: 240, y: 80, x2: 240, y2: 140, rotation: 0 },
  { id: 'W5', kind: 'wire', x: 240, y: 140, x2: 240, y2: 200, rotation: 0 },
  { id: 'W6', kind: 'wire', x: 140, y: 200, x2: 240, y2: 200, rotation: 0 },
];

export const CARDS: InfoCard[] = [
  QUANTITIES,
  {
    id: 'junction',
    title: { en: 'Junction rule', de: 'Knotenregel' },
    body: [
      {
        en: 'At every junction, the currents flowing in add up to the currents flowing out: no charge is lost or piles up. Counting the ones flowing in $+$ and the ones flowing out $-$, the sum is zero.',
        de: 'An jedem Knoten ist die Summe der zufließenden Ströme gleich der Summe der abfließenden: Ladung geht nicht verloren und staut sich nicht. Zählt man zufließende $+$ und abfließende $-$, ist die Summe null.',
      },
      {
        en: 'With $k$ junctions, $k - 1$ rules are independent: the last follows from the others.',
        de: 'Bei $k$ Knoten sind $k - 1$ Regeln unabhängig: Die letzte folgt aus den anderen.',
      },
    ],
    formula: '\\sum I_\\text{in} = \\sum I_\\text{out}',
    figure: { elements: JUNCTION },
  },
  LOOP_CARD,
  ARROWS_CARD,
  OHM,
];

export const KIRCHHOFF: WorksheetGenerator = {
  id: 'kirchhoff-rules',
  family: 'B10',
  title: { en: "Kirchhoff's rules", de: 'Kirchhoffsche Regeln' },
  summary: { en: 'Junction and loop rules for networks that no longer reduce to series and parallel.', de: 'Knoten- und Maschenregel für Netze, die sich nicht mehr zusammenfassen lassen.' },
  given: GIVEN,
  make: makeKirchhoff,
};
