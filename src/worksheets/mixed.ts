import { bridge, loop, network, parallel, part, partsOf, resistance, series, type Net, type Part } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, E12, engine, ohms, seriesValues, stepped, tex, volts } from '../generate/values';
import type { Localized } from '../texts';
import type { InfoCard, Named, Station, Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { OHM, PARALLEL_CARD, QUANTITIES, SERIES_CARD } from './cards';
import { askedStation, CAPTION, givenStation, INTRO, ownStation, PLACEHOLDER, type Given } from './common';
import { writer } from './text';

/**
 * B7 Mixed networks and equivalent resistance: resistors in series and in parallel, nested, a
 * ladder, a bridge. The learner reduces the network step by step to the one resistance the supply
 * sees, then works out the currents and voltages of every resistor. The task gives the supply's
 * voltage, or the constant current of a lab supply.
 */

/** The shape of a scenario's network. */
type Shape = 'mixed' | 'ladder' | 'bridge';

interface Scenario {
  id: string;
  setting: Localized;
  shape: Shape;
  /** How many resistors, at least and at most; a ladder counts its rungs. */
  count: [number, number];
  /** The resistance values to draw from, ohms. */
  values: number[];
  /** The supply's voltage, volts, in steps; and the constant current instead, amperes, in steps. */
  u: [number, number, number];
  i: [number, number, number];
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'speakers',
    setting: {
      en: 'Several loudspeakers are wired to one amplifier output, some in series, some in parallel. The amplifier must not see too small a load resistance.',
      de: 'Mehrere Lautsprecher hängen an einem Verstärkerausgang, manche in Reihe, manche parallel. Der Verstärker darf keinen zu kleinen Lastwiderstand sehen.',
    },
    shape: 'mixed',
    count: [3, 4],
    values: [4, 8, 16],
    u: [8, 16, 1],
    i: [0.5, 2.5, 0.1],
  },
  {
    id: 'seat-heating',
    setting: {
      en: 'The heating of a car seat is made of heating wires joined in series and in parallel.',
      de: 'Die Sitzheizung eines Autos besteht aus Heizdrähten, die in Reihe und parallel geschaltet sind.',
    },
    shape: 'mixed',
    count: [3, 5],
    values: seriesValues(1, 10, E12),
    u: [12, 14, 1],
    i: [1, 6, 0.5],
  },
  {
    id: 'ladder',
    setting: {
      en: 'A digital-to-analog converter divides its reference with an R-2R ladder: resistors $R$ along the line, $2R$ to ground.',
      de: 'Ein Digital-Analog-Umsetzer teilt seine Referenz mit einem R-2R-Netzwerk: Widerstände $R$ entlang der Leitung, $2R$ nach Masse.',
    },
    shape: 'ladder',
    count: [1, 2],
    values: seriesValues(1000, 10000, E12),
    u: [2, 5, 0.5],
    i: [0.0001, 0.001, 0.0001],
  },
  {
    id: 'bridge',
    setting: {
      en: 'On a sensor board five resistors form a bridge; the supply feeds the whole of it.',
      de: 'Auf einer Sensorplatine bilden fünf Widerstände eine Brücke; die Versorgung speist sie als Ganzes.',
    },
    shape: 'bridge',
    count: [5, 5],
    values: seriesValues(100, 1000, E12),
    u: [5, 12, 1],
    i: [0.005, 0.05, 0.005],
  },
];

/** What the task gives: the supply's voltage, or the current a lab supply holds constant. */
export const GIVEN: Variant[] = [
  { id: 'voltage', label: { en: 'The supply voltage', de: 'Die Versorgungsspannung' } },
  { id: 'current', label: { en: 'A constant current', de: 'Ein konstanter Strom' } },
];

/** The id of the supply. */
export const SOURCE = 'U';

/** The network drawn: its parts with their values in ohms, how they are joined, the supply. */
export interface Drawn {
  values: Record<string, number>;
  /** Series and parallel nets; for a bridge its arms and the part across. */
  net: Net | { bridge: [string, string, string, string, string] };
  /** The resistance the supply sees, ohms. */
  total: number;
  /** The supply's voltage, or its current, as given. */
  u: number;
  i: number;
  /** A resistor that, broken, leaves the network joined: for Weiterdenken. */
  breakable: string;
}

const resistorPart = (id: string, value: number): Part => ({ id, kind: 'resistor', r: engine(ohms(value)) });

/** A bridge's resistance: the star at the left middle node turned into a delta. */
function bridgeResistance([r1, r3, r2, r4, r5]: number[]): number {
  const s = r1 * r3 + r3 * r5 + r5 * r1;
  const [rails, top, bottom] = [s / r5, s / r3, s / r1];
  const par = (a: number, b: number) => (a * b) / (a + b);
  return par(rails, par(top, r2) + par(bottom, r4));
}

/** A resistor of a parallel group in `net`, whose break leaves a path. */
function inParallel(net: Net): string | null {
  if ('part' in net) return null;
  if ('parallel' in net) return partsOf(net.parallel[net.parallel.length - 1])[0].id;
  for (const n of net.series) {
    const found = inParallel(n);
    if (found) return found;
  }
  return null;
}

export function drawNetwork(random: Random, scenario: Scenario, given: string): Drawn {
  return drawUntil(
    (): Drawn => {
      const values: Record<string, number> = {};
      /** The next resistor, R1, R2, …, of `ohms`. */
      const next = (ohms: number): Net => {
        const id = `R${Object.keys(values).length + 1}`;
        values[id] = ohms;
        return part(resistorPart(id, ohms));
      };
      let net: Drawn['net'];
      let total: number;
      if (scenario.shape === 'bridge') {
        const ids = ['R1', 'R3', 'R2', 'R4', 'R5'] as const;
        for (const id of ids) values[id] = random.pick(scenario.values);
        net = { bridge: [...ids] };
        total = bridgeResistance(ids.map((id) => values[id]));
      } else {
        if (scenario.shape === 'ladder') {
          // R along the line, 2R down each rung, the last rung's 2R as the termination.
          const r = random.pick(scenario.values);
          const rungs = random.int(scenario.count[0], scenario.count[1]);
          const ladder = (k: number): Net => {
            const along = next(r);
            const down = next(2 * r);
            const rest = k === rungs ? next(2 * r) : ladder(k + 1);
            return series([along, parallel([down, rest])]);
          };
          net = ladder(1);
        } else {
          const n = random.int(scenario.count[0], scenario.count[1]);
          const parts = Array.from({ length: n }, () => partsOf(next(random.pick(scenario.values)))[0]);
          net = network(random, parts, 'mixed');
        }
        total = resistance(net, (p) => values[p.id]);
      }
      const u = stepped(random, ...scenario.u);
      const i = stepped(random, ...scenario.i);
      const breakable = 'bridge' in net ? 'R5' : (inParallel(net) ?? '');
      return { values, net, total, u, i, breakable };
    },
    (d) =>
      // A parallel group to break; a bridge out of balance, so its middle carries current; with the
      // current given, a supply voltage of the scenario's size.
      d.breakable !== '' &&
      (!('bridge' in d.net) || Math.abs(d.values.R1 * d.values.R4 - d.values.R2 * d.values.R3) > 0.05 * d.values.R1 * d.values.R4) &&
      (given !== 'current' || (d.i * d.total >= scenario.u[0] / 2 && d.i * d.total <= scenario.u[1] * 1.5)),
  );
}

/** The circuit: the supply on the left feeding the network. */
function circuitOf(drawn: Drawn, given: string) {
  const supply = part(given === 'current' ? { id: SOURCE, kind: 'currentSource', i: engine(amperes(drawn.i)) } : { id: SOURCE, kind: 'voltageSource', u: engine(volts(drawn.u)) });
  if ('bridge' in drawn.net) {
    const [r1, r3, r2, r4, r5] = drawn.net.bridge.map((id) => part(resistorPart(id, drawn.values[id])));
    return bridge(supply, { topLeft: r1, bottomLeft: r3, topRight: r2, bottomRight: r4 }, r5);
  }
  return loop(supply, drawn.net);
}

const both = (text: string): Localized => ({ en: text, de: text });

export function makeMixed(random: Random, given: string): Worksheet {
  const scenario = random.pick(SCENARIOS);
  const drawn = drawNetwork(random, scenario, given);
  const circuit = circuitOf(drawn, given);
  const ids = Object.keys(drawn.values).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  const current = given === 'current';
  const list = (language: 'en' | 'de') =>
    ids.map((id) => `$R_{${id.slice(1)}} = ${writer({ r: ohms(drawn.values[id]) })((v) => v.r, (v) => v.r)[language]}$`).join(', ');
  const supply = writer({ u: volts(drawn.u), i: amperes(drawn.i) })(
    (v) => (current ? `A lab supply holds the current at $I = ${v.i}$.` : `The supply gives $U = ${v.u}$.`),
    (v) => (current ? `Ein Labornetzteil hält den Strom konstant auf $I = ${v.i}$.` : `Die Versorgung liefert $U = ${v.u}$.`),
  );
  const text: Localized = {
    en: `${scenario.setting.en} The resistors: ${list('en')}. ${supply.en}`,
    de: `${scenario.setting.de} Die Widerstände: ${list('de')}. ${supply.de}`,
  };
  const bridged = 'bridge' in drawn.net;
  const broken = drawn.breakable;
  const inBoth = (f: (language: 'en' | 'de') => string): Localized => ({ en: f('en'), de: f('de') });
  // A5: each resistor and the supply's voltage or current; A28: the equivalent resistance and what the supply leaves open.
  const values: Given[] = [
    ...ids.map((id) => ({ id, symbol: `R_{${id.slice(1)}}`, value: inBoth((language) => tex(ohms(drawn.values[id]), language)) })),
    current ? { id: 'I', symbol: 'I', value: inBoth((language) => tex(amperes(drawn.i), language)) } : { id: 'U', symbol: 'U', value: inBoth((language) => tex(volts(drawn.u), language)) },
  ];
  const asked: Named[] = [{ id: 'Rges', symbol: 'R_{\\mathrm{ges}}', names: ['R_{\\mathrm{ges}}', 'R_{\\mathrm{ers}}', 'R_g'] }, current ? { id: 'U', symbol: 'U' } : { id: 'I', symbol: 'I' }];

  const reduce: Station = {
    id: 'reduce',
    kind: 'A16',
    title: { en: 'Reduce step by step', de: 'Schrittweise zusammenfassen' },
    question: {
      en: 'Merge two resistances in series or in parallel, step by step, until one is left between the supply’s terminals.' + (bridged ? ' Where nothing is in series or parallel, turn a star into a delta.' : ''),
      de: 'Fasse Schritt für Schritt zwei Widerstände in Reihe oder parallel zusammen, bis zwischen den Klemmen der Versorgung einer übrig ist.' + (bridged ? ' Wo nichts in Reihe oder parallel liegt, wandle einen Stern in ein Dreieck um.' : ''),
    },
    check: { type: 'reduce', source: SOURCE },
    cards: bridged ? ['equivalent', 'star-delta'] : ['equivalent'],
    caption: { en: 'Follow the current from the supply: where does it split, where does it meet again?', de: 'Folge dem Strom von der Versorgung: Wo teilt er sich, wo kommt er wieder zusammen?' },
    hints: [
      { text: { en: 'Which two resistors carry the same current, with nothing branching off between them?', de: 'Welche zwei Widerstände führen denselben Strom, ohne dass dazwischen etwas abzweigt?' } },
      {
        text: {
          en: 'Those are in series. Two that hang between the same two nodes are in parallel.' + (bridged ? ' In a bridge neither holds at first: three resistors meeting in one node form a star.' : ''),
          de: 'Die liegen in Reihe. Zwei, die zwischen denselben zwei Knoten hängen, liegen parallel.' + (bridged ? ' In einer Brücke gilt zunächst keins von beiden: Drei Widerstände an einem Knoten bilden einen Stern.' : ''),
        },
        card: bridged ? 'star-delta' : 'equivalent',
      },
      { text: { en: 'Start at the far end from the supply and work back towards it.', de: 'Fang am von der Versorgung entfernten Ende an und arbeite dich zu ihr zurück.' }, card: 'equivalent' },
    ],
    solution: { en: 'Reduced, the network is:', de: 'Zusammengefasst ist das Netzwerk:' },
  };

  const equivalent: Station = {
    id: 'equivalent',
    kind: 'A10',
    title: { en: 'Equivalent resistance', de: 'Ersatzwiderstand' },
    question: { en: 'What resistance does the supply see?', de: 'Welchen Widerstand sieht die Versorgung?' },
    check: { type: 'value', between: SOURCE },
    placeholder: PLACEHOLDER.resistance,
    after: ['reduce'],
    cards: ['equivalent'],
    hints: [
      { text: { en: 'Go through your steps again, now with numbers.', de: 'Geh deine Schritte noch einmal durch, jetzt mit Zahlen.' } },
      { text: { en: 'In series the resistances add up; in parallel their reciprocals do.', de: 'In Reihe addieren sich die Widerstände, parallel ihre Kehrwerte.' }, card: 'equivalent' },
      { text: both('$R_{12} = R_1 + R_2$, $\\quad R_{12} = \\frac{R_1 R_2}{R_1 + R_2}$') },
    ],
    solution: { en: 'Step by step:', de: 'Schritt für Schritt:' },
  };

  const supplyStation: Station = current
    ? {
        id: 'supply',
        kind: 'A10',
        title: { en: 'Voltage across the supply', de: 'Spannung an der Versorgung' },
        question: { en: 'What voltage must the lab supply be set to, to drive that current?', de: 'Welche Spannung stellt das Labornetzteil ein, um diesen Strom zu treiben?' },
        check: { type: 'value', part: SOURCE, quantity: 'voltage' },
        placeholder: PLACEHOLDER.voltage,
        after: ['equivalent'],
        cards: ['ohm'],
        hints: [
          { text: { en: 'For the supply the network is one resistance.', de: 'Für die Versorgung ist das Netzwerk ein einziger Widerstand.' } },
          { text: { en: "Ohm's law for the whole network.", de: 'Das ohmsche Gesetz für das ganze Netzwerk.' }, card: 'ohm' },
          { text: both('$U = R_{\\mathrm{ges}} \\cdot I$') },
        ],
        solution: both('$U = R_{\\mathrm{ges}} \\cdot I$'),
      }
    : {
        id: 'supply',
        kind: 'A10',
        title: { en: 'Total current', de: 'Gesamtstrom' },
        question: { en: 'What current does the supply deliver?', de: 'Welchen Strom liefert die Versorgung?' },
        check: { type: 'value', part: SOURCE, quantity: 'current' },
        placeholder: PLACEHOLDER.current,
        after: ['equivalent'],
        cards: ['ohm'],
        hints: [
          { text: { en: 'For the supply the network is one resistance.', de: 'Für die Versorgung ist das Netzwerk ein einziger Widerstand.' } },
          { text: { en: "Ohm's law for the whole network.", de: 'Das ohmsche Gesetz für das ganze Netzwerk.' }, card: 'ohm' },
          { text: both('$I = \\frac{U}{R_{\\mathrm{ges}}}$') },
        ],
        solution: both('$I = \\frac{U}{R_{\\mathrm{ges}}}$'),
      };

  const table: Station = {
    id: 'table',
    kind: 'A12',
    title: { en: 'Fill in the table', de: 'Tabelle ausfüllen' },
    question: { en: 'Give voltage, current and power of each resistor.', de: 'Gib Spannung, Strom und Leistung jedes Widerstands an.' },
    check: { type: 'table', rows: ids.map((id) => ({ part: id, symbol: `R_{${id.slice(1)}}` })), quantities: ['voltage', 'current', 'power'] },
    after: ['supply'],
    cards: ['equivalent', 'ohm'],
    hints: [
      { text: { en: 'Go back through your steps, from the whole network to the single resistors.', de: 'Geh deine Schritte zurück, vom ganzen Netzwerk zu den einzelnen Widerständen.' } },
      {
        text: {
          en: 'A merged resistance in series carries the current of its two parts; one in parallel has the voltage of its two parts.',
          de: 'Ein in Reihe zusammengefasster Widerstand führt den Strom seiner beiden Teile; ein parallel zusammengefasster hat die Spannung seiner beiden Teile.',
        },
        card: 'equivalent',
      },
      { text: both('$U_k = R_k I_k$, $\\quad P_k = U_k I_k$'), card: 'ohm' },
    ],
    solution: { en: 'Resistor by resistor:', de: 'Widerstand für Widerstand:' },
  };

  // The sub-tasks as on paper, each under its part.
  const tasks: Localized[] = [
    { en: 'Reduce the network step by step and give its equivalent resistance.', de: 'Fassen Sie das Netzwerk schrittweise zusammen, und geben Sie seinen Ersatzwiderstand an.' },
    current
      ? { en: 'Calculate the supply voltage, then U, I and P of every resistor.', de: 'Berechnen Sie die Versorgungsspannung, dann U, I und P jedes Widerstands.' }
      : { en: 'Calculate the total current, then U, I and P of every resistor.', de: 'Berechnen Sie den Gesamtstrom, dann U, I und P jedes Widerstands.' },
  ];
  return {
    id: 'mixed',
    family: 'B7',
    title: { en: 'Mixed networks', de: 'Gemischte Schaltungen' },
    intro: INTRO,
    scenario: text,
    circuit: circuit.elements,
    frames: [],
    caption: CAPTION,
    parts: [
      { title: { en: 'a) Equivalent resistance', de: 'a) Ersatzwiderstand' }, task: tasks[0], stations: [givenStation(values), askedStation(asked), reduce, equivalent] },
      { title: { en: 'b) Currents and voltages', de: 'b) Ströme und Spannungen' }, task: tasks[1], stations: [supplyStation, table, ownStation(['supply'])] },
    ],
    further: [
      {
        id: 'broken',
        kind: 'A22',
        title: { en: `$R_{${broken.slice(1)}}$ breaks`, de: `$R_{${broken.slice(1)}}$ geht kaputt` },
        question: {
          en: `$R_{${broken.slice(1)}}$ breaks and no longer conducts. What resistance does the supply see now?`,
          de: `$R_{${broken.slice(1)}}$ geht kaputt und leitet nicht mehr. Welchen Widerstand sieht die Versorgung jetzt?`,
        },
        check: { type: 'value', between: SOURCE, changes: [{ part: broken, remove: true }] },
        placeholder: PLACEHOLDER.resistance,
        after: ['equivalent'],
        cards: ['equivalent'],
        hints: [
          { text: { en: 'What is left of the network once that path is gone?', de: 'Was bleibt vom Netzwerk, wenn dieser Weg fehlt?' } },
          { text: { en: 'Leave the broken resistor out and reduce again.', de: 'Lass den kaputten Widerstand weg und fasse neu zusammen.' }, card: 'equivalent' },
          { text: { en: 'With one path fewer the resistance can only rise.', de: 'Mit einem Weg weniger kann der Widerstand nur steigen.' } },
        ],
        solution: { en: 'Reduced without it:', de: 'Ohne ihn zusammengefasst:' },
      },
    ],
    cards: [EQUIVALENT, STAR_DELTA, SERIES_CARD, PARALLEL_CARD, OHM, QUANTITIES],
  };
}

export const EQUIVALENT: InfoCard = {
  id: 'equivalent',
  title: { en: 'Equivalent resistance', de: 'Ersatzwiderstand' },
  body: [
    {
      en: 'A network of resistors looks to its supply like one resistor: its equivalent resistance. It is found step by step, merging two at a time.',
      de: 'Ein Netzwerk aus Widerständen wirkt auf seine Versorgung wie ein einziger Widerstand: sein Ersatzwiderstand. Man findet ihn Schritt für Schritt, je zwei auf einmal zusammengefasst.',
    },
    {
      en: 'Two resistors are in series when the same current flows through both and nothing branches off between them; in parallel when both hang between the same two nodes.',
      de: 'Zwei Widerstände liegen in Reihe, wenn derselbe Strom durch beide fließt und dazwischen nichts abzweigt; parallel, wenn beide zwischen denselben zwei Knoten hängen.',
    },
    {
      en: 'Going back through the steps gives every current and voltage: a merged resistance in series shares its current, one in parallel its voltage.',
      de: 'Rückwärts durch die Schritte erhält man jeden Strom und jede Spannung: Ein in Reihe zusammengefasster Widerstand teilt seinen Strom, ein parallel zusammengefasster seine Spannung.',
    },
  ],
  formula: 'R_{\\mathrm{Reihe}} = R_1 + R_2 \\qquad R_{\\mathrm{parallel}} = \\frac{R_1 R_2}{R_1 + R_2}',
  figure: { elements: loop(part({ id: 'U', kind: 'voltageSource', u: '12V' }), series([part({ id: 'R1', kind: 'resistor', r: '100\\Omega' }), parallel([part({ id: 'R2', kind: 'resistor', r: '220\\Omega' }), part({ id: 'R3', kind: 'resistor', r: '470\\Omega' })])])).elements },
};

export const STAR_DELTA: InfoCard = {
  id: 'star-delta',
  title: { en: 'Star–delta conversion', de: 'Stern-Dreieck-Umwandlung' },
  body: [
    {
      en: 'Some networks, such as a bridge, have no two resistors in series or in parallel. Three resistors meeting in one node (a star) can then be replaced by three between their outer ends (a delta), or back; seen from outside, nothing changes.',
      de: 'Manche Netzwerke, etwa eine Brücke, haben keine zwei Widerstände in Reihe oder parallel. Drei Widerstände, die sich in einem Knoten treffen (ein Stern), lassen sich dann durch drei zwischen ihren äußeren Enden ersetzen (ein Dreieck) oder umgekehrt; von außen ändert sich nichts.',
    },
    {
      en: 'Star to delta: each side of the delta is the sum of the products of the star resistors in pairs, divided by the star resistor opposite. Delta to star: each arm is the product of the two adjacent sides, divided by the sum of all three.',
      de: 'Stern zu Dreieck: Jede Dreieckseite ist die Summe der paarweisen Produkte der Sternwiderstände, geteilt durch den gegenüberliegenden Sternwiderstand. Dreieck zu Stern: Jeder Arm ist das Produkt der beiden anliegenden Seiten, geteilt durch die Summe aller drei.',
    },
  ],
  formula: 'R_{ab} = \\frac{R_a R_b + R_b R_c + R_c R_a}{R_c} \\qquad R_a = \\frac{R_{ab} R_{ca}}{R_{ab} + R_{bc} + R_{ca}}',
};

export const MIXED: WorksheetGenerator = {
  id: 'mixed',
  family: 'B7',
  title: { en: 'Mixed networks', de: 'Gemischte Schaltungen' },
  summary: { en: 'Series and parallel together: reduce a network step by step.', de: 'Reihe und parallel gemischt: ein Netz Schritt für Schritt zusammenfassen.' },
  given: GIVEN,
  make: makeMixed,
};
