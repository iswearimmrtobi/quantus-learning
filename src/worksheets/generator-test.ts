import { loop, network, parallel, part, partsOf, resistance, series, type Net, type Part } from '../generate/circuit';
import type { Random } from '../generate/random';
import { engine, ohms, resistor, stepped, tex, volts } from '../generate/values';
import type { Localized } from '../texts';
import type { Station, Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { OHM, PARALLEL_CARD, QUANTITIES, SERIES_CARD } from './cards';
import { CAPTION, PLACEHOLDER } from './common';
import { EQUIVALENT } from './mixed';

/**
 * A lesson for trying out the circuit generator (src/generate/), offered only in debug mode: a
 * network of the shape chosen, drawn anew for every seed, with the stations that let the engine
 * check what was drawn. Not a task family: not on the map, not in the path or the practice.
 */

export const SHAPES: Variant[] = [
  { id: 'mixed', label: { en: 'Mixed', de: 'Gemischt' } },
  { id: 'series', label: { en: 'Series', de: 'Reihe' } },
  { id: 'parallel', label: { en: 'Parallel', de: 'Parallel' } },
  { id: 'ladder', label: { en: 'Ladder', de: 'Leiter' } },
];

const SOURCE = 'U';

const both = (text: string): Localized => ({ en: text, de: text });

/** The net of the shape `shape`, its resistors R1, R2, … with their values in ohms. */
export function drawGenerated(random: Random, shape: string): { net: Net; values: Record<string, number> } {
  const values: Record<string, number> = {};
  const next = (value: number): Part => {
    const id = `R${Object.keys(values).length + 1}`;
    values[id] = value;
    return { id, kind: 'resistor', r: engine(ohms(value)) };
  };
  if (shape === 'ladder') {
    const rungs = random.int(1, 3);
    const rung = (k: number): Net => {
      const along = part(next(resistor(random, 10, 10000)));
      const down = part(next(resistor(random, 10, 10000)));
      const rest = k === rungs ? part(next(resistor(random, 10, 10000))) : rung(k + 1);
      return series([along, parallel([down, rest])]);
    };
    return { net: rung(1), values };
  }
  const n = random.int(shape === 'mixed' ? 3 : 2, 7);
  const parts = Array.from({ length: n }, () => next(resistor(random, 10, 10000)));
  return { net: network(random, parts, shape as 'series' | 'parallel' | 'mixed'), values };
}

/** The net as a formula, for the scenario: `R1 + (R2 ∥ R3)`. */
const formula = (net: Net, top = true): string => {
  if ('part' in net) return `R_{${net.part.id.slice(1)}}`;
  const inner = 'series' in net ? net.series.map((n) => formula(n, false)).join(' + ') : net.parallel.map((n) => formula(n, false)).join(' \\parallel ');
  return top ? inner : `(${inner})`;
};

export function makeGeneratorTest(random: Random, shape: string): Worksheet {
  const { net, values } = drawGenerated(random, shape);
  const u = stepped(random, 1, 24, 1);
  const circuit = loop(part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(u)) }), net);
  const ids = partsOf(net).map((p) => p.id);
  const total = resistance(net, (p) => values[p.id]);
  const list = (language: 'en' | 'de') => ids.map((id) => `$R_{${id.slice(1)}} = ${tex(ohms(values[id]), language)}$`).join(', ');
  const scenario: Localized = {
    en: `Generator test (${shape}, ${ids.length} resistors): ${list('en')}; $U = ${tex(volts(u), 'en')}$. Drawn as $R_{\\mathrm{ges}} = ${formula(net)}$ ≈ ${total.toPrecision(4)} Ω.`,
    de: `Generator-Test (${shape}, ${ids.length} Widerstände): ${list('de')}; $U = ${tex(volts(u), 'de')}$. Gezogen als $R_{\\mathrm{ges}} = ${formula(net)}$ ≈ ${total.toPrecision(4)} Ω.`,
  };
  const hints = (text: string): Station['hints'] => [{ text: both(text) }, { text: both(text) }, { text: both(text) }];

  const reduce: Station = {
    id: 'reduce',
    kind: 'A16',
    title: { en: 'Reduce step by step', de: 'Schrittweise zusammenfassen' },
    question: { en: 'Merge the network until one resistance is left.', de: 'Fasse das Netzwerk zusammen, bis ein Widerstand übrig ist.' },
    check: { type: 'reduce', source: SOURCE },
    cards: ['equivalent'],
    hints: hints('Series: same current; parallel: same two nodes.'),
    solution: { en: 'Reduced:', de: 'Zusammengefasst:' },
  };
  const equivalent: Station = {
    id: 'equivalent',
    kind: 'A10',
    title: { en: 'Equivalent resistance', de: 'Ersatzwiderstand' },
    question: { en: 'What resistance does the supply see?', de: 'Welchen Widerstand sieht die Versorgung?' },
    check: { type: 'value', between: SOURCE },
    placeholder: PLACEHOLDER.resistance,
    cards: ['equivalent'],
    hints: hints('$R_{\\mathrm{ges}}$ as the scenario gives it.'),
    solution: { en: 'Step by step:', de: 'Schritt für Schritt:' },
  };
  const current: Station = {
    id: 'current',
    kind: 'A10',
    title: { en: 'Total current', de: 'Gesamtstrom' },
    question: { en: 'What current does the supply deliver?', de: 'Welchen Strom liefert die Versorgung?' },
    check: { type: 'value', part: SOURCE, quantity: 'current' },
    placeholder: PLACEHOLDER.current,
    after: ['equivalent'],
    cards: ['ohm'],
    hints: hints('$I = \\frac{U}{R_{\\mathrm{ges}}}$'),
    solution: both('$I = \\frac{U}{R_{\\mathrm{ges}}}$'),
  };
  const table: Station = {
    id: 'table',
    kind: 'A12',
    title: { en: 'Every resistor', de: 'Jeder Widerstand' },
    question: { en: 'Voltage, current and power of each resistor.', de: 'Spannung, Strom und Leistung jedes Widerstands.' },
    check: { type: 'table', rows: ids.map((id) => ({ part: id, symbol: `R_{${id.slice(1)}}` })), quantities: ['voltage', 'current', 'power'] },
    after: ['current'],
    cards: ['ohm'],
    hints: hints('$U_k = R_k I_k$, $\\quad P_k = U_k I_k$'),
    solution: { en: 'Resistor by resistor:', de: 'Widerstand für Widerstand:' },
  };

  return {
    id: GENERATOR_TEST.id,
    family: GENERATOR_TEST.family,
    title: GENERATOR_TEST.title,
    intro: { en: 'Debug: a network drawn by the generator, checked by the engine.', de: 'Debug: ein vom Generator gezogenes Netzwerk, von der Engine geprüft.' },
    scenario,
    circuit: circuit.elements,
    frames: [],
    caption: CAPTION,
    parts: [
      { title: { en: 'a) The network', de: 'a) Das Netzwerk' }, stations: [reduce, equivalent] },
      { title: { en: 'b) Currents and voltages', de: 'b) Ströme und Spannungen' }, stations: [current, table] },
    ],
    further: [],
    cards: [EQUIVALENT, SERIES_CARD, PARALLEL_CARD, OHM, QUANTITIES],
  };
}

export const GENERATOR_TEST: WorksheetGenerator = {
  id: 'generator-test',
  family: 'DBG',
  title: { en: 'Generator test', de: 'Generator-Test' },
  summary: { en: 'Debug: a random network of the shape chosen.', de: 'Debug: ein zufälliges Netzwerk der gewählten Form.' },
  given: SHAPES,
  make: makeGeneratorTest,
};
