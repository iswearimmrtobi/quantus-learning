import { loop, network, parallel, part, partsOf, resistance, series, type Net, type Part } from '@sdk/circuit';
import type { Random } from '@sdk/random';
import { drawn } from '@sdk/scenarios';
import { valueStation, worked } from '@sdk/builders';
import { amperes, drawUntil, engine, ohms, tex, volts } from '@sdk/values';
import { both, writer, type Both } from '@sdk/text';
import { defineGenerator } from '@sdk/model';
import type { InfoCard, Named, Station, Variant, Sheet, WorkingStep } from '@sdk/model';
import { OHM, PARALLEL_CARD, QUANTITIES, SERIES_CARD } from '../cards';
import { askedStation, CAPTION, givenStation, INTRO, ownStation, PLACEHOLDER, type Given } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * B7 Mixed networks and equivalent resistance: resistors in series and in parallel, nested, or a
 * ladder; nothing that needs a star–delta conversion. The learner reduces the network step by
 * step to the one resistance the supply sees, then works out the currents and voltages of every resistor. The task gives the supply's
 * voltage, or the constant current of a lab supply.
 */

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
  /** Series and parallel nets. */
  net: Net;
  /** The resistance the supply sees, ohms. */
  total: number;
  /** The supply's voltage, or its current, as given. */
  u: number;
  i: number;
  /** A resistor that, broken, leaves the network joined: for Weiterdenken. */
  breakable: string;
}

const resistorPart = (id: string, value: number): Part => ({ id, kind: 'resistor', r: engine(ohms(value)) });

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
      let net: Net;
      if (scenario.shape === 'ladder') {
        // R along the line, 2R down each rung, the last rung's 2R as the termination.
        const r = random.pick(scenario.resistances);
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
        const parts = Array.from({ length: n }, () => partsOf(next(random.pick(scenario.resistances)))[0]);
        net = network(random, parts, 'mixed');
      }
      const total = resistance(net, (p) => values[p.id]);
      const u = drawn(random, scenario.voltage);
      const i = drawn(random, scenario.current);
      const breakable = inParallel(net) ?? '';
      return { values, net, total, u, i, breakable };
    },
    (d) =>
      // A parallel group to break; with the current given, a supply voltage of the scenario's size.
      d.breakable !== '' &&
      (given !== 'current' || (d.i * d.total >= scenario.voltage.from / 2 && d.i * d.total <= scenario.voltage.to * 1.5)),
  );
}

/** `net` without the part `broken`: a series path through it is open, a parallel group loses that path. */
function without(net: Net, broken: string): Net | null {
  if ('part' in net) return net.part.id === broken ? null : net;
  if ('series' in net) {
    const kept = net.series.map((n) => without(n, broken));
    return kept.some((n) => n === null) ? null : { series: kept as Net[] };
  }
  const kept = net.parallel.flatMap((n) => without(n, broken) ?? []);
  return kept.length === 0 ? null : kept.length === 1 ? kept[0] : { parallel: kept };
}

/**
 * The working of the network: merged step by step from the inside out, each merge named by its
 * resistors (`R_{12}`), the outermost `R_{\\mathrm{ges}}`; then back from the supply to every
 * resistor, the current through a series group and the voltage across a parallel one.
 */
export function mixedWorking(d: Drawn, current: boolean) {
  const indices = (net: Net) => partsOf(net).map((p) => p.id.slice(1)).join('');
  const key = (net: Net, letter: string, root: Net, top: string) => (net === root ? top : 'part' in net ? `${letter}${net.part.id.slice(1)}` : `${letter}${indices(net)}`);
  const names: Record<string, string> = { U: 'U', I: 'I', Rges: 'R_{\\mathrm{ges}}', Rnew: "R_{\\mathrm{ges}}'" };
  const name = (k: string) => (names[k] ??= `${k[0]}_{${k.slice(1)}}`);
  const line = (quantity: string, formula: string, values: Parameters<typeof worked>[2] = {}): WorkingStep => {
    for (const k of [quantity, ...[...formula.matchAll(/\\sym\{(\w+)\}/g)].map((m) => m[1])]) name(k);
    return worked(quantity, formula, values, { names: { ...names } });
  };
  const ohmsOf = (net: Net) => Object.fromEntries(partsOf(net).map((p) => [`R${p.id.slice(1)}`, ohms(d.values[p.id])]));
  /** The merges of `net`, inside first, the outermost under `top`. */
  const merges = (net: Net, root: Net, top: string): WorkingStep[] => {
    if ('part' in net) return [];
    const children = 'series' in net ? net.series : net.parallel;
    const inner = children.flatMap((n) => merges(n, root, top));
    const ks = children.map((n) => `\\sym{${key(n, 'R', root, top)}}`);
    const formula = 'series' in net ? ks.join(' + ') : ks.length === 2 ? `\\frac{${ks[0]} \\cdot ${ks[1]}}{${ks[0]} + ${ks[1]}}` : `\\frac{1}{${ks.map((k) => `\\frac{1}{${k}}`).join(' + ')}}`;
    return [...inner, line(key(net, 'R', root, top), formula, ohmsOf(net))];
  };
  const root = d.net;
  const reduce = merges(root, root, 'Rges');
  const given = current ? { I: amperes(d.i) } : { U: volts(d.u) };
  const supply = current ? line('U', '\\sym{Rges} \\cdot \\sym{I}', given) : line('I', '\\frac{\\sym{U}}{\\sym{Rges}}', given);
  /** Down from a group whose current (`I…`) or voltage (`U…`) is known, to its resistors' U, I and P. */
  const down = (net: Net, known: string): WorkingStep[] => {
    if ('part' in net) {
      const k = net.part.id.slice(1);
      const r = { [`R${k}`]: ohms(d.values[net.part.id]) };
      return known.startsWith('I')
        ? [line(`U${k}`, `\\sym{R${k}} \\cdot \\sym{${known}}`, r), line(`P${k}`, `\\sym{U${k}} \\cdot \\sym{${known}}`)]
        : [line(`I${k}`, `\\frac{\\sym{${known}}}{\\sym{R${k}}}`, r), line(`P${k}`, `\\sym{${known}} \\cdot \\sym{I${k}}`)];
    }
    const series = 'series' in net;
    return (series ? net.series : net.parallel).flatMap((child) => {
      if ('part' in child) return down(child, known);
      // A group in series takes the current: its voltage; one in parallel the voltage: its current.
      const k = indices(child);
      return series
        ? [line(`U${k}`, `\\sym{R${k}} \\cdot \\sym{${known}}`), ...down(child, `U${k}`)]
        : [line(`I${k}`, `\\frac{\\sym{${known}}}{\\sym{R${k}}}`), ...down(child, `I${k}`)];
    });
  };
  // The supply's current flows through a network in series, its voltage is across one in parallel; given, it is written down first.
  const top = 'parallel' in root ? 'U' : 'I';
  const first = top === (current ? 'I' : 'U') ? [line(top, `\\sym{${top}}`, given)] : [supply];
  const pruned = without(root, d.breakable);
  return {
    equivalent: reduce,
    supply: [...reduce, supply],
    table: [...reduce, ...first, ...down(root, top)],
    broken: pruned ? merges(pruned, pruned, 'Rnew') : [],
  };
}

/** The circuit: the supply on the left feeding the network. */
function circuitOf(drawn: Drawn, given: string) {
  const supply = part(given === 'current' ? { id: SOURCE, kind: 'currentSource', i: engine(amperes(drawn.i)) } : { id: SOURCE, kind: 'voltageSource', u: engine(volts(drawn.u)) });
  return loop(supply, drawn.net);
}

export function makeMixed(random: Random, given: string, scenario: Scenario): Sheet {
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
  const text: Both = {
    en: `${scenario.setting.en} The resistors: ${list('en')}. ${supply.en}`,
    de: `${scenario.setting.de} Die Widerstände: ${list('de')}. ${supply.de}`,
  };
  const broken = drawn.breakable;
  const working = mixedWorking(drawn, current);
  const inBoth = (f: (language: 'en' | 'de') => string): Both => ({ en: f('en'), de: f('de') });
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
      en: 'Merge two resistances in series or in parallel, step by step, until one is left between the supply’s terminals.',
      de: 'Fasse Schritt für Schritt zwei Widerstände in Reihe oder parallel zusammen, bis zwischen den Klemmen der Versorgung einer übrig ist.',
    },
    check: { type: 'reduce', source: SOURCE },
    cards: ['equivalent'],
    caption: { en: 'Follow the current from the supply: where does it split, where does it meet again?', de: 'Folge dem Strom von der Versorgung: Wo teilt er sich, wo kommt er wieder zusammen?' },
    hints: [
      { text: { en: 'Which two resistors carry the same current, with nothing branching off between them?', de: 'Welche zwei Widerstände führen denselben Strom, ohne dass dazwischen etwas abzweigt?' } },
      {
        text: {
          en: 'Those are in series. Two that hang between the same two nodes are in parallel.',
          de: 'Die liegen in Reihe. Zwei, die zwischen denselben zwei Knoten hängen, liegen parallel.',
        },
        card: 'equivalent',
      },
      { text: { en: 'Start at the far end from the supply and work back towards it.', de: 'Fang am von der Versorgung entfernten Ende an und arbeite dich zu ihr zurück.' }, card: 'equivalent' },
    ],
    solution: { en: 'Reduced, the network is:', de: 'Zusammengefasst ist das Netzwerk:' },
  };

  const equivalent = valueStation({
    id: 'equivalent',
    title: { en: 'Equivalent resistance', de: 'Ersatzwiderstand' },
    question: { en: 'What resistance does the supply see?', de: 'Welchen Widerstand sieht die Versorgung?' },
    check: { between: SOURCE },
    placeholder: PLACEHOLDER.resistance,
    after: ['reduce'],
    cards: ['equivalent'],
    hints: [
      { en: 'Go through your steps again, now with numbers.', de: 'Geh deine Schritte noch einmal durch, jetzt mit Zahlen.' },
      { text: { en: 'In series the resistances add up; in parallel their reciprocals do.', de: 'In Reihe addieren sich die Widerstände, parallel ihre Kehrwerte.' }, card: 'equivalent' },
      both('$R_{12} = R_1 + R_2$, $\\quad R_{12} = \\frac{R_1 R_2}{R_1 + R_2}$'),
    ],
    solution: { en: 'Step by step:', de: 'Schritt für Schritt:' },
    working: working.equivalent,
  });

  const supplyStation: Station = current
    ? valueStation({
        id: 'supply',
        title: { en: 'Voltage across the supply', de: 'Spannung an der Versorgung' },
        question: { en: 'What voltage must the lab supply be set to, to drive that current?', de: 'Welche Spannung stellt das Labornetzteil ein, um diesen Strom zu treiben?' },
        check: { part: SOURCE, quantity: 'voltage' },
        after: ['equivalent'],
        cards: ['ohm'],
        hints: [
          { en: 'For the supply the network is one resistance.', de: 'Für die Versorgung ist das Netzwerk ein einziger Widerstand.' },
          { text: { en: "Ohm's law for the whole network.", de: 'Das ohmsche Gesetz für das ganze Netzwerk.' }, card: 'ohm' },
          both('$U = R_{\\mathrm{ges}} \\cdot I$'),
        ],
        working: working.supply,
      })
    : valueStation({
        id: 'supply',
        title: { en: 'Total current', de: 'Gesamtstrom' },
        question: { en: 'What current does the supply deliver?', de: 'Welchen Strom liefert die Versorgung?' },
        check: { part: SOURCE, quantity: 'current' },
        after: ['equivalent'],
        cards: ['ohm'],
        hints: [
          { en: 'For the supply the network is one resistance.', de: 'Für die Versorgung ist das Netzwerk ein einziger Widerstand.' },
          { text: { en: "Ohm's law for the whole network.", de: 'Das ohmsche Gesetz für das ganze Netzwerk.' }, card: 'ohm' },
          both('$I = \\frac{U}{R_{\\mathrm{ges}}}$'),
        ],
        working: working.supply,
      });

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
    working: working.table,
  };

  // The sub-tasks as on paper, each under its part.
  const tasks: Both[] = [
    { en: 'Reduce the network step by step and give its equivalent resistance.', de: 'Fassen Sie das Netzwerk schrittweise zusammen, und geben Sie seinen Ersatzwiderstand an.' },
    current
      ? { en: 'Calculate the supply voltage, then U, I and P of every resistor.', de: 'Berechnen Sie die Versorgungsspannung, dann U, I und P jedes Widerstands.' }
      : { en: 'Calculate the total current, then U, I and P of every resistor.', de: 'Berechnen Sie den Gesamtstrom, dann U, I und P jedes Widerstands.' },
  ];
  return {
    intro: INTRO,
    scenario: text,
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      frames: [],
      caption: CAPTION,
    },
    parts: [
      { title: { en: 'a) Equivalent resistance', de: 'a) Ersatzwiderstand' }, task: tasks[0], stations: [givenStation(values), askedStation(asked), reduce, equivalent] },
      { title: { en: 'b) Currents and voltages', de: 'b) Ströme und Spannungen' }, task: tasks[1], stations: [supplyStation, table, ownStation(['supply'])] },
    ],
    further: [
      valueStation({
        id: 'broken',
        kind: 'A22',
        title: { en: `$R_{${broken.slice(1)}}$ breaks`, de: `$R_{${broken.slice(1)}}$ geht kaputt` },
        question: {
          en: `$R_{${broken.slice(1)}}$ breaks and no longer conducts. What resistance does the supply see now?`,
          de: `$R_{${broken.slice(1)}}$ geht kaputt und leitet nicht mehr. Welchen Widerstand sieht die Versorgung jetzt?`,
        },
        check: { between: SOURCE, changes: [{ part: broken, remove: true }] },
        placeholder: PLACEHOLDER.resistance,
        after: ['equivalent'],
        cards: ['equivalent'],
        hints: [
          { en: 'What is left of the network once that path is gone?', de: 'Was bleibt vom Netzwerk, wenn dieser Weg fehlt?' },
          { text: { en: 'Leave the broken resistor out and reduce again.', de: 'Lass den kaputten Widerstand weg und fasse neu zusammen.' }, card: 'equivalent' },
          { en: 'With one path fewer the resistance can only rise.', de: 'Mit einem Weg weniger kann der Widerstand nur steigen.' },
        ],
        solution: { en: 'Reduced without it:', de: 'Ohne ihn zusammengefasst:' },
        working: working.broken,
      }),
    ],
    cards: [EQUIVALENT, SERIES_CARD, PARALLEL_CARD, OHM, QUANTITIES],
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
  example: {
    en: '$100\\,\\Omega$ in series with $220\\,\\Omega \\parallel 470\\,\\Omega$: $\\frac{220 \\cdot 470}{690}\\,\\Omega \\approx 150\\,\\Omega$, so $R_{\\mathrm{ges}} \\approx 250\\,\\Omega$.',
    de: '$100\\,\\Omega$ in Reihe mit $220\\,\\Omega \\parallel 470\\,\\Omega$: $\\frac{220 \\cdot 470}{690}\\,\\Omega \\approx 150\\,\\Omega$, also $R_{\\mathrm{ges}} \\approx 250\\,\\Omega$.',
  },
  figure: { elements: loop(part({ id: 'U', kind: 'voltageSource', u: '12V' }), series([part({ id: 'R1', kind: 'resistor', r: '100\\Omega' }), parallel([part({ id: 'R2', kind: 'resistor', r: '220\\Omega' }), part({ id: 'R3', kind: 'resistor', r: '470\\Omega' })])])).elements },
};

export const MIXED = defineGenerator({
  id: 'mixed',
  family: 'B7',
  title: { en: 'Mixed networks', de: 'Gemischte Schaltungen' },
  summary: { en: 'Series and parallel together: reduce a network step by step.', de: 'Reihe und parallel gemischt: ein Netz Schritt für Schritt zusammenfassen.' },
  given: GIVEN,
  scenarios: SCENARIOS,
  make: makeMixed,
});
