import { HALF, type EditorElement } from '@quantus/circuit/model';
import { loop, part, series } from '../generate/circuit';
import type { Random } from '../generate/random';
import { drawUntil, engine, num, ohms, significant, stepped, volts, watts } from '../generate/values';
import type { Localized } from '../texts';
import type { ChoiceOption, InfoCard, Named, Station, Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { OHM, QUANTITIES, SERIES_CARD } from './cards';
import { askedStation, CAPTION, givenStation, INTRO, ownStation, PLACEHOLDER, type Given } from './common';
import { CROSS_SECTIONS, componentStation } from './components';
import { exploreStation } from './building';
import { capital, writer, type Language } from './text';

/**
 * B3 Line resistance and voltage drop: a cable's two cores, out and back, are resistances of their
 * own, of the metal's specific resistance, their length and cross-section, and warmer more. The
 * load gets what they leave of the supply. An extension reel, a garden pump far from the house, a
 * car's cable to a compressor, an aluminium cable to a shed, a solar cable on a hot roof. The task
 * gives the cable's data, or each core's resistance as an ohmmeter shows it.
 */

/** The metals of cables, as Quantus has them: specific resistance at 20 °C in Ω·mm²/m, and α in 1/K. */
export const METALS = {
  copper: { rho: 0.0172, alpha: 0.0039, name: { en: 'copper', de: 'Kupfer' } },
  aluminium: { rho: 0.0282, alpha: 0.0039, name: { en: 'aluminium', de: 'Aluminium' } },
} as const;
type Metal = keyof typeof METALS;

export interface Scenario {
  id: string;
  setting: Localized;
  source: Localized;
  load: Localized;
  /** The load, and its rating: watts at the supply voltage. */
  loadName: Record<Language, string>;
  u: number[];
  power: [number, number, number];
  metal: Metal;
  /** The cable's length in metres, and the cross-sections it may have, mm². */
  length: [number, number, number];
  areas: number[];
  /** The temperature of the cable, °C. */
  temp: number;
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'reel',
    setting: { en: 'A fan heater runs in the garden shed on a long extension reel.', de: 'Ein Heizlüfter läuft im Gartenhaus an einer langen Kabeltrommel.' },
    source: { en: 'Socket', de: 'Steckdose' },
    load: { en: 'Fan heater', de: 'Heizlüfter' },
    loadName: { en: 'the fan heater', de: 'der Heizlüfter' },
    u: [230],
    power: [1500, 2300, 100],
    metal: 'copper',
    length: [25, 50, 5],
    areas: [1.5],
    temp: 20,
  },
  {
    id: 'pump',
    setting: { en: 'A garden pump stands by a pond far from the house, on a cable laid through the lawn.', de: 'Eine Gartenpumpe steht an einem Teich weit vom Haus, an einem Kabel durch den Rasen.' },
    source: { en: 'Socket', de: 'Steckdose' },
    load: { en: 'Pump', de: 'Pumpe' },
    loadName: { en: 'the pump', de: 'die Pumpe' },
    u: [230],
    power: [600, 1200, 100],
    metal: 'copper',
    length: [40, 80, 10],
    areas: [1, 1.5],
    temp: 20,
  },
  {
    id: 'car',
    setting: { en: 'A tyre compressor runs from the car battery on a cable to the boot.', de: 'Ein Reifenkompressor läuft an der Autobatterie, mit einem Kabel bis in den Kofferraum.' },
    source: { en: 'Car battery', de: 'Autobatterie' },
    load: { en: 'Compressor', de: 'Kompressor' },
    loadName: { en: 'the compressor', de: 'der Kompressor' },
    u: [12],
    power: [120, 180, 10],
    metal: 'copper',
    length: [3, 6, 0.5],
    areas: [1.5, 2.5],
    temp: 20,
  },
  {
    id: 'shed',
    setting: { en: 'A workshop at the end of a long garden gets its supply through an aluminium cable.', de: 'Eine Werkstatt am Ende eines langen Gartens wird über ein Aluminiumkabel versorgt.' },
    source: { en: 'House supply', de: 'Hausanschluss' },
    load: { en: 'Workshop', de: 'Werkstatt' },
    loadName: { en: 'the workshop', de: 'die Werkstatt' },
    u: [230],
    power: [2000, 3600, 200],
    metal: 'aluminium',
    length: [100, 200, 20],
    areas: [16, 25],
    temp: 20,
  },
  {
    id: 'roof',
    setting: {
      en: 'A battery charger runs from a solar system on a cable across a roof, which the sun heats to 60 °C.',
      de: 'Ein Ladegerät läuft an einer Solaranlage, über ein Kabel auf dem Dach, das die Sonne auf 60 °C aufheizt.',
    },
    source: { en: 'Solar system', de: 'Solaranlage' },
    load: { en: 'Charger', de: 'Ladegerät' },
    loadName: { en: 'the charger', de: 'das Ladegerät' },
    u: [24],
    power: [240, 480, 40],
    metal: 'copper',
    length: [10, 20, 2],
    areas: [4, 6],
    temp: 60,
  },
  {
    id: 'motorhome',
    setting: { en: 'In a motorhome the fridge stands at the back, on a cable from the leisure battery at the front.', de: 'In einem Wohnmobil steht der Kühlschrank hinten, an einem Kabel von der Bordbatterie vorne.' },
    source: { en: 'Leisure battery', de: 'Bordbatterie' },
    load: { en: 'Fridge', de: 'Kühlschrank' },
    loadName: { en: 'the fridge', de: 'der Kühlschrank' },
    u: [12],
    power: [40, 70, 5],
    metal: 'copper',
    length: [3, 6, 0.5],
    areas: [1.5, 2.5],
    temp: 20,
  },
];

/** What the task gives: the cable's data, or each core's resistance as an ohmmeter shows it. */
export const GIVEN: Variant[] = [
  { id: 'cable', label: { en: 'Material, length and cross-section', de: 'Material, Länge und Querschnitt' } },
  { id: 'measured', label: { en: 'Each core measured with an ohmmeter', de: 'Jede Ader mit dem Ohmmeter gemessen' } },
];

export const SOURCE = 'U';
export const LOAD = 'RL';
/** The cores out and back: resistors in the wires at the top and the bottom of the loop. */
export const CORES = ['RLtg1', 'RLtg2'] as const;

/** The labels of the cores' frames, out and back, by frame id. */
export const CORE_LABELS = {
  out: { en: 'Core out', de: 'Hinleiter' },
  back: { en: 'Core back', de: 'Rückleiter' },
} as const;

/** A core's resistance as the exam carries it on: ohms, and as Quantus reads it. */
export const coreOf = (d: Drawn) => ({ r: d.core, exact: coreValue(d, 'cable') });

export interface Drawn {
  /** The supply's voltage; the load's rated voltage, where it is not the supply's. */
  u: number;
  rated?: number;
  /** The supply's inner resistance, ohms, where it is a real source. */
  ri?: number;
  /** The load's rating, and its resistance, ohms. */
  p: number;
  r: number;
  length: number;
  area: number;
  temp: number;
  metal: Metal;
  /** The specific resistance at the cable's temperature, Ω·mm²/m. */
  rho: number;
  /** One core's resistance, ohms: as worked out, or as measured (three digits). */
  core: number;
}

/**
 * Values an exam gives the cable's task: the supply's voltage, and its inner resistance carried
 * from an earlier part, the battery being a real one. The load is then rated at the scenario's
 * voltage, not the supply's.
 */
export interface LinePins {
  u?: number;
  ri?: number;
}

/** The specific resistance of `metal` at `temp` °C, Ω·mm²/m. */
export const rhoAt = (metal: Metal, temp: number) => significant(METALS[metal].rho * (1 + METALS[metal].alpha * (temp - 20)), 12);

/** Draws a cable that takes a noticeable share of the supply, 1 % to 15 %; `pins` fix values an exam gives. */
export function drawLine(random: Random, scenario: Scenario, given: string, pins: LinePins = {}): Drawn {
  return drawUntil(
    () => {
      const nominal = random.pick(scenario.u);
      const u = pins.u ?? nominal;
      const rated = u === nominal ? undefined : nominal;
      const p = stepped(random, ...scenario.power);
      const length = stepped(random, ...scenario.length);
      const area = random.pick(scenario.areas);
      // An ohmmeter measures a cable lying in the cool shed: at 20 °C.
      const temp = given === 'measured' ? 20 : scenario.temp;
      const rho = rhoAt(scenario.metal, temp);
      const exact = (rho * length) / area;
      const core = given === 'measured' ? significant(exact, 3) : significant(exact, 12);
      const r = significant((nominal * nominal) / p, 12);
      return { u, ...(rated ? { rated } : {}), ...(pins.ri ? { ri: pins.ri } : {}), p, r, length, area, temp, metal: scenario.metal, rho, core };
    },
    (d) => {
      const drop = (2 * d.core) / ((d.ri ?? 0) + 2 * d.core + d.r);
      // The cross-section that keeps 3 % is one a shop sells.
      const need = (2 * d.core * d.area * 0.97) / (0.03 * d.r);
      return drop > 0.01 && drop < 0.15 && need <= CROSS_SECTIONS[CROSS_SECTIONS.length - 1];
    },
  );
}

/** The load's resistance as Quantus reads it, from its rating. */
export const loadOf = (d: Drawn) => `\\frac{(${engine(volts(d.rated ?? d.u))})^2}{${engine(watts(d.p))}}`;
/** The load as the text gives it: by its rating plate. */
const ratedLoad = (d: Drawn) => ({ ratedU: engine(volts(d.rated ?? d.u)), ratedP: engine(watts(d.p)) });

/** The battery's inner resistance, in series with its source voltage where it is a real one. */
export const INNER = 'Ri';

/** The supply: the source voltage, and the inner resistance in series where it is a real source. */
const supplyOf = (d: Drawn) => {
  const source = { id: SOURCE, kind: 'voltageSource' as const, u: engine(volts(d.u)) };
  return d.ri ? series([part(source), part({ id: INNER, kind: 'resistor', r: engine(ohms(d.ri)) })], { id: 'source' }) : part(source, { id: 'source' });
};

/** A core's resistance as Quantus reads it, ρ·l/A: of `rho` in Ω·mm²/m, `length` in m and `area` in mm². */
export const coreOhms = (rho: number, length: number | string, area: number) =>
  `\\frac{${rho}\\,\\Omega\\cdot\\mathrm{mm^2}/\\mathrm{m}\\cdot ${length}\\,\\mathrm{m}}{${area}\\,\\mathrm{mm^2}}`;

/** A core's resistance in the circuit: of its metal at its temperature, its length and cross-section, or as measured. */
const coreValue = (d: Drawn, given: string) => (given === 'measured' ? engine(ohms(d.core)) : coreOhms(d.rho, d.length, d.area));

/**
 * A core as the circuit has it, from `from` to `to`: a resistor in the middle, as the learner draws
 * it, with ideal leads to its ends.
 */
function core(id: string, from: { x: number; y: number }, to: { x: number; y: number }, d: Drawn, given: string): EditorElement[] {
  const mid = (from.x + to.x) / 2;
  const toward = Math.sign(to.x - from.x);
  return [
    { id: `${id}a`, kind: 'wire', x: from.x, y: from.y, x2: mid - toward * HALF, y2: from.y, rotation: 0 },
    { id, kind: 'resistor', x: mid, y: from.y, rotation: toward < 0 ? 180 : 0, r: coreValue(d, given) },
    { id: `${id}b`, kind: 'wire', x: mid + toward * HALF, y: from.y, x2: to.x, y2: to.y, rotation: 0 },
  ];
}

/** How far a core starts from the supply's and the load's terminals, drawing units. */
const INSET = 140;

/** The circuit: the supply on the left, the load on the right, the cores at the top and the bottom. */
export function lineCircuit(d: Drawn, given: string) {
  const circuit = loop(supplyOf(d), part({ id: LOAD, kind: 'resistor', ...ratedLoad(d) }, { id: 'load' }), {
    across: 520,
  });
  const ys = circuit.elements.filter((e) => e.kind === 'wire' && e.y === e.y2 && e.x !== e.x2).map((e) => e.y);
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  const elements = circuit.elements.flatMap((e): EditorElement[] => {
    if (e.kind !== 'wire' || e.y !== e.y2 || e.x === e.x2 || (e.y !== top && e.y !== bottom)) return [e];
    // The core out runs at the top from the supply's plus; the core back at the bottom. Each lies
    // between two short ideal leads, so that its frame stays clear of the supply's and the load's.
    const toward = Math.sign(e.x2! - e.x) * INSET;
    const [from, to] = [{ x: e.x + toward, y: e.y }, { x: e.x2! - toward, y: e.y }];
    return [
      { ...e, x2: from.x, y2: from.y },
      ...core(e.y === top ? CORES[0] : CORES[1], from, to, d, given),
      { ...e, id: `${e.id}c`, x: to.x, y: to.y },
    ];
  });
  return { elements, frames: circuit.frames };
}

/** The cable as a text gives it, per language. */
function cableText(d: Drawn, given: string, language: Language): string {
  const metal = METALS[d.metal].name[language];
  const length = `${num(d.length, language)}\\,\\mathrm{m}`;
  if (given === 'measured') {
    const area = `${num(d.area, language)}\\,\\mathrm{mm^2}`;
    const r = `${num(d.core, language)}\\,\\Omega`;
    return language === 'en'
      ? `The cable has two cores of ${metal}, $A = ${area}$ each. An ohmmeter shows $${r}$ for each core.`
      : `Das Kabel hat zwei Adern aus ${metal}, je $A = ${area}$. Ein Ohmmeter zeigt für jede Ader $${r}$.`;
  }
  const area = `${num(d.area, language)}\\,\\mathrm{mm^2}`;
  const warm = d.temp !== 20 ? (language === 'en' ? ` It is $${d.temp}\\,°\\mathrm{C}$ warm.` : ` Es ist $${d.temp}\\,°\\mathrm{C}$ warm.`) : '';
  return language === 'en'
    ? `The cable is $l = ${length}$ long and has two cores of ${metal}, $A = ${area}$ each.${warm}`
    : `Das Kabel ist $l = ${length}$ lang und hat zwei Adern aus ${metal}, je $A = ${area}$.${warm}`;
}

const LINE_CARD: InfoCard = {
  id: 'line',
  title: { en: 'Line resistance', de: 'Leitungswiderstand' },
  body: [
    {
      en: 'A wire is a resistance too: the longer it is, the larger; the thicker, the smaller. How well the metal conducts is its specific resistance $\\rho$.',
      de: 'Auch ein Draht ist ein Widerstand: je länger, desto größer; je dicker, desto kleiner. Wie gut das Metall leitet, sagt sein spezifischer Widerstand $\\rho$.',
    },
    {
      en: 'Copper has $\\rho = 0.0172\\,\\Omega\\,\\mathrm{mm^2}/\\mathrm{m}$, aluminium $0.0282\\,\\Omega\\,\\mathrm{mm^2}/\\mathrm{m}$ (at 20 °C).',
      de: 'Kupfer hat $\\rho = 0{,}0172\\,\\Omega\\,\\mathrm{mm^2}/\\mathrm{m}$, Aluminium $0{,}0282\\,\\Omega\\,\\mathrm{mm^2}/\\mathrm{m}$ (bei 20 °C).',
    },
    {
      en: 'The current goes out through one core and back through the other: a cable of length $l$ is $2l$ of wire, in series with the load. What drops across the cores is missing at the load: the voltage drop.',
      de: 'Der Strom fließt durch eine Ader hin und durch die andere zurück: Ein Kabel der Länge $l$ ist $2l$ Draht, in Reihe mit der Last. Was an den Adern abfällt, fehlt an der Last: der Spannungsabfall.',
    },
  ],
  formula: 'R = \\frac{\\rho \\cdot l}{A} \\qquad \\Delta U = 2 R \\cdot I \\qquad U_L = U - \\Delta U',
};

const TEMPERATURE_CARD: InfoCard = {
  id: 'temperature',
  title: { en: 'Temperature coefficient', de: 'Temperaturkoeffizient' },
  body: [
    {
      en: 'A metal conducts worse when it is warm: its resistance grows by the share $\\alpha$ for every kelvin above 20 °C. Copper and aluminium have $\\alpha = 0.0039\\,\\mathrm{K}^{-1}$: 40 K warmer, almost 16 % more.',
      de: 'Ein Metall leitet schlechter, wenn es warm ist: Sein Widerstand wächst je Kelvin über 20 °C um den Anteil $\\alpha$. Kupfer und Aluminium haben $\\alpha = 0{,}0039\\,\\mathrm{K}^{-1}$: 40 K wärmer, fast 16 % mehr.',
    },
  ],
  formula: 'R_\\vartheta = R_{20} \\cdot \\left(1 + \\alpha \\cdot (\\vartheta - 20\\,°\\mathrm{C})\\right)',
};

/** A1: the cable's model, among small pictures: both cores in series with the load. */
function modelStation(random: Random, d: Drawn): Station {
  const supply = supplyOf(d);
  const load = part({ id: LOAD, kind: 'resistor', ...ratedLoad(d) });
  const r = (id: string) => part({ id, kind: 'resistor', r: engine(ohms(d.core)) });
  const options: ChoiceOption[] = [
    { id: 'both', text: { en: 'A resistance for each core, in series with the load', de: 'Ein Widerstand je Ader, in Reihe mit der Last' }, picture: loop(supply, series([r(CORES[1]), load, r(CORES[0])])).elements, right: true },
    {
      id: 'one',
      text: { en: 'One resistance for the cable', de: 'Ein Widerstand für das Kabel' },
      picture: loop(supply, series([load, r(CORES[0])])).elements,
      why: { en: 'The current runs out and back: part of the voltage drops across each core.', de: 'Der Strom fließt hin und zurück: An jeder Ader fällt ein Teil der Spannung ab.' },
    },
    {
      id: 'ideal',
      text: { en: 'The load alone: the cable is ideal', de: 'Nur die Last: Das Kabel ist ideal' },
      picture: loop(supply, load).elements,
      why: { en: 'A long, thin cable is no ideal wire: it holds the current back like any resistor.', de: 'Ein langes, dünnes Kabel ist kein idealer Draht: Es hemmt den Strom wie jeder Widerstand.' },
    },
    {
      id: 'parallel',
      text: { en: 'A resistance beside the load', de: 'Ein Widerstand neben der Last' },
      picture: loop(supply, { parallel: [load, r(CORES[0])] }).elements,
      why: { en: 'The cores lie in the path of the current, not beside it: in series.', de: 'Die Adern liegen im Weg des Stroms, nicht daneben: in Reihe.' },
    },
  ];
  return {
    id: 'model',
    kind: 'A1',
    title: { en: 'The cable’s model', de: 'Das Ersatzschaltbild des Kabels' },
    question: { en: 'Which circuit models the cable and the load?', de: 'Welche Schaltung bildet Kabel und Last nach?' },
    check: { type: 'choice', options: random.shuffle(options) },
    cards: ['line'],
    hints: [
      { text: { en: 'Which way does the current take from the supply to the load and back?', de: 'Welchen Weg nimmt der Strom von der Versorgung zur Last und zurück?' } },
      { text: { en: 'Out through one core, back through the other.', de: 'Hin durch die eine Ader, zurück durch die andere.' }, card: 'line' },
      { text: { en: 'Each core is a resistance in that one path.', de: 'Jede Ader ist ein Widerstand auf diesem einen Weg.' }, card: 'series' },
    ],
    solution: { en: 'Two line resistances, one per core, in series with the load.', de: 'Zwei Leitungswiderstände, einer je Ader, in Reihe mit der Last.' },
  };
}

/** A5: the supply and the load's rating, the cable's length (unless measured) and cross-section, a core as measured. */
function givenOf(d: Drawn, measured: boolean, say: (en: (v: Record<'u' | 'p' | 'n', string>) => string, de: (v: Record<'u' | 'p' | 'n', string>) => string) => Localized): Given[] {
  const both = (text: (language: Language) => string): Localized => ({ en: text('en'), de: text('de') });
  return [
    d.ri ? { id: 'U', symbol: 'U_q', names: ['U_q', 'U_0', 'U'], value: say((v) => v.u, (v) => v.u) } : { id: 'U', symbol: 'U', value: say((v) => v.u, (v) => v.u) },
    ...(d.rated ? [{ id: 'UN', symbol: 'U_N', value: say((v) => v.n, (v) => v.n) }] : []),
    { id: 'P', symbol: 'P', names: ['P', 'P_N'], value: say((v) => v.p, (v) => v.p) },
    ...(measured ? [] : [{ id: 'l', symbol: 'l', value: both((language) => `${num(d.length, language)}\\,\\mathrm{m}`) }]),
    { id: 'A', symbol: 'A', names: ['A', 'q'], value: both((language) => `${num(d.area, language)}\\,\\mathrm{mm^2}`) },
    ...(measured ? [{ id: 'Rc', symbol: 'R_{\\mathrm{Ltg}}', names: ['R_{\\mathrm{Ltg}}', 'R_{\\mathrm{Ader}}'], value: both((language) => `${num(d.core, language)}\\,\\Omega`) }] : []),
  ];
}

/** A28: the current and the voltage at the load, with a core's resistance or the cable's length. */
const askedOf = (measured: boolean, drop: boolean): Named[] => [
  ...(measured ? [] : [{ id: 'Rc', symbol: 'R_{\\mathrm{Ltg}}', names: ['R_{\\mathrm{Ltg}}', 'R_{\\mathrm{Ader}}'] }]),
  { id: 'I', symbol: 'I' },
  ...(drop ? [DROP] : []),
  { id: 'UL', symbol: 'U_L' },
  ...(measured ? [{ id: 'l', symbol: 'l' }] : []),
];

/** The voltage drop across the cable, as an exam part asks it. */
export const DROP: Named = { id: 'dU', symbol: '\\Delta U', names: ['\\Delta U', 'U_{\\mathrm{Ltg}}', 'U_{\\mathrm{Kabel}}'] };

export function makeLine(random: Random, given: string): Worksheet {
  const scenario = random.pick(SCENARIOS);
  return lineSheet(random, given, scenario, drawLine(random, scenario, given));
}

/**
 * The worksheet of `scenario` with the values `d` drawn for it, as an exam part takes it too.
 * `from`: the letter of the exam's part the battery's inner resistance $R_i$ was worked out in,
 * where `d` has one.
 */
export function lineSheet(random: Random, given: string, scenario: Scenario, d: Drawn, from?: string): Worksheet {
  const circuit = lineCircuit(d, given);
  const say = writer({ u: volts(d.u), p: watts(d.p), n: volts(d.rated ?? d.u) });
  const rated = d.ri
    ? say(
        (v) => `${capital(scenario.loadName.en)} is rated $${v.p}$ at $${v.n}$. Supply: the ${scenario.source.en.toLowerCase()} from ${from}), $U_q = ${v.u}$, with its inner resistance $R_i$ from ${from}).`,
        (v) => `${capital(scenario.loadName.de)} ist für $${v.p}$ bei $${v.n}$ ausgelegt. Versorgung: ${scenario.source.de} aus ${from}), $U_q = ${v.u}$, mit dem Innenwiderstand $R_i$ aus ${from}).`,
      )
    : say(
        (v) => `${capital(scenario.loadName.en)} is rated $${v.p}$ at $${v.u}$; the supply gives $U = ${v.u}$.`,
        (v) => `${capital(scenario.loadName.de)} ist für $${v.p}$ bei $${v.u}$ ausgelegt; die Versorgung liefert $U = ${v.u}$.`,
      );
  const measured = given === 'measured';
  const both = (text: string): Localized => ({ en: text, de: text });
  // With a real battery, its inner resistance takes its share too.
  const currentFormula = d.ri ? '$I = \\frac{U_q}{R_i + 2R + R_L}$' : '$I = \\frac{U}{2R + R_L}$';
  const loadFormula = d.ri ? 'U_L = U_q - (R_i + 2R) \\cdot I' : 'U_L = U - 2R \\cdot I';
  const rhoText = (language: Language) => `${num(d.rho, language)}\\,\\Omega\\,\\mathrm{mm^2}/\\mathrm{m}`;

  const coreStation: Station = {
    id: 'core',
    kind: 'A10',
    title: { en: 'Resistance of one core', de: 'Widerstand einer Ader' },
    question: { en: 'What resistance does one core of the cable have?', de: 'Welchen Widerstand hat eine Ader des Kabels?' },
    check: { type: 'value', part: CORES[0], quantity: 'resistance' },
    placeholder: '0.5Ohm',
    after: ['model'],
    cards: ['line', ...(d.temp !== 20 ? ['temperature'] : [])],
    hints: [
      { text: { en: 'What makes a wire’s resistance?', de: 'Wovon hängt der Widerstand eines Drahts ab?' }, card: 'line' },
      d.temp !== 20
        ? { text: { en: 'Its metal, length and cross-section; and it is warm, which raises $\\rho$.', de: 'Von Metall, Länge und Querschnitt; und das Kabel ist warm, was $\\rho$ erhöht.' }, card: 'temperature' }
        : { text: { en: 'Its metal, length and cross-section.', de: 'Von Metall, Länge und Querschnitt.' }, card: 'line' },
      { text: { en: `$R = \\frac{\\rho \\cdot l}{A}$ with $\\rho = ${rhoText('en')}$`, de: `$R = \\frac{\\rho \\cdot l}{A}$ mit $\\rho = ${rhoText('de')}$` } },
    ],
    solution: { en: '$R = \\frac{\\rho \\cdot l}{A}$, for one core of length $l$.', de: '$R = \\frac{\\rho \\cdot l}{A}$, für eine Ader der Länge $l$.' },
  };
  const current: Station = {
    id: 'current',
    kind: 'A10',
    title: { en: 'Current $I$', de: 'Strom $I$' },
    question: { en: 'What current flows through the cable?', de: 'Welcher Strom fließt durch das Kabel?' },
    check: { type: 'value', part: LOAD, quantity: 'current' },
    placeholder: PLACEHOLDER.current,
    after: [measured ? 'model' : 'core'],
    cards: ['series', 'ohm'],
    hints: [
      { text: { en: 'What does the current pass on its way?', de: 'Was durchfließt der Strom auf seinem Weg?' } },
      d.ri
        ? {
            text: {
              en: `The battery’s inner resistance $R_i$ from ${from}), both cores and the load, in series; the load’s resistance from its rating: $R_L = \\frac{U_N^2}{P}$.`,
              de: `Der Innenwiderstand $R_i$ der Batterie aus ${from}), beide Adern und die Last, in Reihe; der Widerstand der Last aus ihrer Nennleistung: $R_L = \\frac{U_N^2}{P}$.`,
            },
            card: 'series',
          }
        : { text: { en: 'Both cores and the load, in series; the load’s resistance from its rating: $R_L = \\frac{U^2}{P}$.', de: 'Beide Adern und die Last, in Reihe; der Widerstand der Last aus ihrer Nennleistung: $R_L = \\frac{U^2}{P}$.' }, card: 'series' },
      { text: both(currentFormula), card: 'ohm' },
    ],
    solution: both(currentFormula),
  };
  /** The drop across the whole cable, both cores: as an exam part asks it. */
  const drop: Station = {
    id: 'drop',
    kind: 'A10',
    title: { en: 'Voltage drop across the cable', de: 'Spannungsabfall am Kabel' },
    question: { en: 'How much voltage drops across the cable, both cores together?', de: 'Wie viel Spannung fällt am Kabel ab, an beiden Adern zusammen?' },
    check: { type: 'value', part: CORES[0], quantity: 'voltage', times: 2 },
    placeholder: PLACEHOLDER.voltage,
    after: ['current'],
    cards: ['line'],
    hints: [
      { text: { en: 'What does each core take of the voltage?', de: 'Wie viel Spannung nimmt jede Ader?' } },
      { text: { en: 'Each core is a resistor $R$ with the current $I$ through it: $R \\cdot I$; there are two.', de: 'Jede Ader ist ein Widerstand $R$, durch den $I$ fließt: $R \\cdot I$; es sind zwei.' }, card: 'line' },
      { text: both('$\\Delta U = 2R \\cdot I$') },
    ],
    solution: both('$\\Delta U = 2R \\cdot I$'),
  };
  const atLoad: Station = {
    id: 'load-voltage',
    kind: 'A10',
    title: { en: 'Voltage at the load', de: 'Spannung an der Last' },
    question: { en: `What voltage is left across ${scenario.loadName.en}?`, de: `Welche Spannung liegt noch an der Last (${scenario.load.de})?` },
    check: { type: 'value', part: LOAD, quantity: 'voltage' },
    placeholder: PLACEHOLDER.voltage,
    after: ['current'],
    cards: ['line'],
    hints: [
      { text: { en: 'How much of the supply voltage drops across the two cores?', de: 'Wie viel der Versorgungsspannung fällt an den beiden Adern ab?' } },
      d.ri
        ? { text: { en: 'The drop $\\Delta U = 2R \\cdot I$, and $R_i \\cdot I$ inside the battery.', de: 'Der Spannungsabfall $\\Delta U = 2R \\cdot I$, dazu $R_i \\cdot I$ in der Batterie.' }, card: 'line' }
        : { text: { en: 'The drop $\\Delta U = 2R \\cdot I$.', de: 'Der Spannungsabfall $\\Delta U = 2R \\cdot I$.' }, card: 'line' },
      { text: both(`$${loadFormula}$, or $R_L \\cdot I$.`) },
    ],
    solution: both(`$${loadFormula} = R_L \\cdot I$`),
  };
  const rho20 = METALS[d.metal].rho;
  const length: Station = {
    id: 'length',
    kind: 'A10',
    title: { en: 'How long is the cable?', de: 'Wie lang ist das Kabel?' },
    question: { en: 'The label with the cable’s length is gone. How long is it?', de: 'Das Etikett mit der Kabellänge ist weg. Wie lang ist es?' },
    check: { type: 'value', expected: `\\frac{${engine(ohms(d.core))}\\cdot ${d.area}\\,\\mathrm{mm^2}}{${rho20}\\,\\Omega\\cdot\\mathrm{mm^2}/\\mathrm{m}}`, tolerance: 0.01 },
    placeholder: '25m',
    after: ['model'],
    cards: ['line'],
    hints: [
      { text: { en: 'Which formula links a core’s resistance to its length?', de: 'Welche Formel verbindet den Widerstand einer Ader mit ihrer Länge?' }, card: 'line' },
      { text: { en: `$R = \\frac{\\rho \\cdot l}{A}$, with $\\rho = ${num(rho20, 'en')}\\,\\Omega\\,\\mathrm{mm^2}/\\mathrm{m}$.`, de: `$R = \\frac{\\rho \\cdot l}{A}$, mit $\\rho = ${num(rho20, 'de')}\\,\\Omega\\,\\mathrm{mm^2}/\\mathrm{m}$.` } },
      { text: { en: 'Solved for $l$: $l = \\frac{R \\cdot A}{\\rho}$.', de: 'Nach $l$ umgestellt: $l = \\frac{R \\cdot A}{\\rho}$.' } },
    ],
    solution: { en: '$l = \\frac{R \\cdot A}{\\rho}$', de: '$l = \\frac{R \\cdot A}{\\rho}$' },
  };

  const coreRho = rhoAt(d.metal, d.temp);
  // The sub-tasks as on paper, each under its part.
  const tasks: Localized[] = [
    { en: 'Draw the cable’s model.', de: 'Zeichnen Sie das Ersatzschaltbild des Kabels.' },
    measured
      ? { en: 'Calculate the current, the voltage at the load and the cable’s length.', de: 'Berechnen Sie den Strom, die Spannung an der Last und die Länge des Kabels.' }
      : { en: 'Calculate a core’s resistance, the current and the voltage at the load.', de: 'Berechnen Sie den Widerstand einer Ader, den Strom und die Spannung an der Last.' },
    { en: 'Choose a cable that keeps the drop within 3 %.', de: 'Wählen Sie ein Kabel, das den Spannungsabfall unter 3 % hält.' },
  ];
  const sheet: Worksheet = {
    id: 'line',
    family: 'B3',
    title: { en: 'Line resistance and voltage drop', de: 'Leitungswiderstand und Spannungsabfall' },
    intro: INTRO,
    scenario: { en: `${scenario.setting.en} ${rated.en} ${cableText(d, given, 'en')}`, de: `${scenario.setting.de} ${rated.de} ${cableText(d, given, 'de')}` },
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      frames: [
        { ...circuit.frames.find((f) => f.id === 'source')!, label: scenario.source },
        { ...circuit.frames.find((f) => f.id === 'load')!, label: scenario.load },
        { id: 'out', label: CORE_LABELS.out, members: [CORES[0]], terminals: [], closed: false },
        { id: 'back', label: CORE_LABELS.back, members: [CORES[1]], terminals: [], closed: false },
      ],
      frameCards: { source: 'line', load: 'ohm', out: 'line', back: 'line' },
      // A27: the text gives a core's material, length and cross-section, not its resistance: the learner
      // draws each core as a resistor, with the value they work out or none.
      ...(measured ? {} : { open: [...CORES] }),
      drawNote: measured
        ? {
            en: 'Each core of the cable is a resistor of its own, with the value the ohmmeter shows: draw each as a resistor and frame it on its own, “Core out” from the plus terminal of the source to the load, “Core back” the other.',
            de: 'Jede Ader des Kabels ist ein Widerstand für sich, mit dem Wert, den das Ohmmeter zeigt: Zeichne jede als Widerstand und rahme sie einzeln ein, „Hinleiter“ vom Pluspol der Quelle zur Last, „Rückleiter“ die andere.',
          }
        : {
            en: 'Each core of the cable is a resistor of its own: draw each as a resistor, without a value (or with the one you work out), and frame it on its own, “Core out” from the plus terminal of the source to the load, “Core back” the other.',
            de: 'Jede Ader des Kabels ist ein Widerstand für sich: Zeichne jede als Widerstand, ohne Wert (oder mit dem, den du ausrechnest), und rahme sie einzeln ein, „Hinleiter“ vom Pluspol der Quelle zur Last, „Rückleiter“ die andere.',
          },
      caption: CAPTION,
    },
    parts: [
      { title: { en: 'a) The model', de: 'a) Das Modell' }, task: tasks[0], stations: [givenStation(givenOf(d, measured, say)), askedStation(askedOf(measured, !!from && !measured)), modelStation(random, d)] },
      { title: { en: 'b) Calculation', de: 'b) Berechnung' }, task: tasks[1], stations: [...(measured ? [current, atLoad, length] : [coreStation, current, ...(from ? [drop] : []), atLoad]), ownStation(['model'])] },
    ],
    further: [
      d.temp !== 20
        ? {
            id: 'cold',
            kind: 'A22',
            title: { en: 'A cold night', de: 'Eine kalte Nacht' },
            question: { en: 'At night the cable cools to −10 °C. What resistance does one core have now?', de: 'Nachts kühlt das Kabel auf −10 °C ab. Welchen Widerstand hat eine Ader jetzt?' },
            check: { type: 'value', part: CORES[0], quantity: 'resistance', changes: CORES.map((id) => ({ part: id, set: { r: coreOhms(rhoAt(d.metal, -10), d.length, d.area) } })) },
            placeholder: '0.5Ohm',
            after: ['core'],
            cards: ['temperature'],
            hints: [
              { text: { en: 'Does a metal conduct better or worse when it is cold?', de: 'Leitet ein Metall kalt besser oder schlechter?' } },
              { text: { en: 'Better: its resistance falls by $\\alpha$ per kelvin.', de: 'Besser: Sein Widerstand sinkt um $\\alpha$ je Kelvin.' }, card: 'temperature' },
              { text: { en: '$R_{-10} = R_{20} \\cdot (1 + \\alpha \\cdot (-30\\,\\mathrm{K}))$', de: '$R_{-10} = R_{20} \\cdot (1 + \\alpha \\cdot (-30\\,\\mathrm{K}))$' } },
            ],
            solution: { en: 'About 12 % less than at 20 °C, and much less than on the hot roof.', de: 'Etwa 12 % weniger als bei 20 °C, und viel weniger als auf dem heißen Dach.' },
          }
        : {
            id: 'longer',
            kind: 'A22',
            title: { en: 'Twice as long', de: 'Doppelt so lang' },
            question: { en: `The cable is swapped for one twice as long. What voltage is left across ${scenario.loadName.en} now?`, de: `Das Kabel wird gegen eines mit doppelter Länge getauscht. Welche Spannung liegt jetzt noch an der Last (${scenario.load.de})?` },
            check: {
              type: 'value',
              part: LOAD,
              quantity: 'voltage',
              changes: CORES.map((id) => ({ part: id, set: { r: measured ? `2\\cdot ${engine(ohms(d.core))}` : coreOhms(d.rho, 2 * d.length, d.area) } })),
            },
            placeholder: PLACEHOLDER.voltage,
            after: ['load-voltage'],
            cards: ['line'],
            hints: [
              { text: { en: 'What does twice the length do to each core?', de: 'Was macht die doppelte Länge mit jeder Ader?' } },
              { text: { en: 'Twice the resistance: $R = \\frac{\\rho \\cdot l}{A}$.', de: 'Den doppelten Widerstand: $R = \\frac{\\rho \\cdot l}{A}$.' }, card: 'line' },
              { text: { en: 'Work the current out again, with $4R + R_L$.', de: 'Rechne den Strom neu, mit $4R + R_L$.' } },
            ],
            solution: { en: '$U_L = U \\cdot \\frac{R_L}{4R + R_L}$', de: '$U_L = U \\cdot \\frac{R_L}{4R + R_L}$' },
          },
    ],
    cards: [LINE_CARD, TEMPERATURE_CARD, SERIES_CARD, OHM, QUANTITIES],
  };

  // A19 and A21, after the rest is drawn. They take the supply as ideal: a real battery's sheet (an
  // exam's) has none.
  if (d.ri) return sheet;
  const r = d.r;
  // The length at which the drop is 3 %: 2ρl/A = 0.03/0.97 · R_L.
  const longest = significant((0.03 / 0.97) * r * d.area / (2 * coreRho), 12);
  // The slider reaches past both: twice the cable, and half again the longest that keeps 97 %.
  const reach = Math.max(2 * d.length, 1.5 * longest);
  const magnitude = 10 ** Math.floor(Math.log10(reach));
  const max = Number((Math.ceil(reach / magnitude) * magnitude).toPrecision(6));
  const step = Number((max / 100).toPrecision(1));
  const atEnd = (d.u * r) / (r + (2 * coreRho * max) / d.area);
  const floor = Math.floor((atEnd * 0.98) / (d.u / 20)) * (d.u / 20);
  const stations: Station[] = [];
  if (!measured)
    stations.push(
      exploreStation({
        id: 'explore',
        title: { en: 'Lengthen the cable', de: 'Das Kabel verlängern' },
        question: {
          en: 'Change the cable’s length with the slider: the figure and the plot of the load’s voltage follow. Up to which length is at least 97 % of the supply voltage across the load?',
          de: 'Ändere die Kabellänge mit dem Schieberegler: Schaltbild und Diagramm der Spannung an der Last folgen. Bis zu welcher Länge liegen an der Last mindestens 97 % der Versorgungsspannung?',
        },
        slider: { part: CORES[0], also: [CORES[1]], field: 'r', template: coreOhms(d.rho, '{x}', d.area), symbol: 'l', unit: 'm', min: step, max, step, start: d.length },
        plot: {
          latex: `\\frac{${d.u}\\cdot ${r}}{${r} + \\frac{2\\cdot ${coreRho}\\cdot x}{${d.area}}}`,
          x: { symbol: 'l', unit: 'm', min: 0, max },
          y: { symbol: 'U_L', unit: 'V', min: Number(floor.toPrecision(6)), max: d.u },
        },
        check: { expected: `\\frac{0.03}{0.97}\\cdot ${loadOf(d)}\\cdot\\frac{${d.area}\\,\\mathrm{mm^2}}{2\\cdot ${coreRho}\\,\\Omega\\cdot\\mathrm{mm^2}/\\mathrm{m}}`, tolerance: 0.04 },
        placeholder: '25m',
        after: ['load-voltage'],
        cards: ['line'],
        hints: [
          { text: { en: 'What voltage is 97 % of the supply?', de: 'Welche Spannung sind 97 % der Versorgung?' } },
          { text: { en: 'Find where the curve falls to that height, and read the length below it.', de: 'Suche, wo die Kurve auf diese Höhe fällt, und lies die Länge darunter ab.' } },
          { text: { en: 'Or work it out: across the cores may drop $\\frac{3}{97}$ of the voltage across the load, $2R = \\frac{0.03}{0.97} R_L$.', de: 'Oder rechne: An den Adern dürfen $\\frac{3}{97}$ der Spannung an der Last abfallen, $2R = \\frac{0{,}03}{0{,}97} R_L$.' }, card: 'line' },
        ],
        solution: { en: '$l = \\frac{0.03}{0.97} \\cdot R_L \\cdot \\frac{A}{2\\rho}$', de: '$l = \\frac{0{,}03}{0{,}97} \\cdot R_L \\cdot \\frac{A}{2\\rho}$' },
      }),
    );
  // The cross-section that keeps the drop within 3 % at this length: 2ρl/A ≤ 0.03/0.97 · R_L.
  const cableLength = measured ? (d.core * d.area) / rho20 : d.length;
  const need = significant((2 * coreRho * cableLength * 0.97) / (0.03 * r), 12);
  const better = { en: 'That one keeps the drop low, but a thinner one does too, and costs less.', de: 'Dieses hält den Spannungsabfall klein, aber ein dünneres tut es auch und kostet weniger.' };
  stations.push(
    componentStation({
      id: 'rating',
      title: { en: 'A better cable', de: 'Ein besseres Kabel' },
      question: {
        en: `Which cross-section is the smallest that keeps the drop within 3 % of the supply, at the same length and of ${METALS[d.metal].name.en}?`,
        de: `Welcher Querschnitt ist der kleinste, der den Spannungsabfall unter 3 % der Versorgung hält, bei gleicher Länge und aus ${METALS[d.metal].name.de}?`,
      },
      ratings: CROSS_SECTIONS,
      need,
      unit: 'mm^2',
      why: { low: { en: 'Too thin: more than 3 % still drops across the cores.', de: 'Zu dünn: An den Adern fallen noch mehr als 3 % ab.' }, high: better, best: better },
      after: ['load-voltage'],
      cards: ['line'],
      hints: [
        { text: { en: 'How large may the two cores together be, against the load?', de: 'Wie groß dürfen beide Adern zusammen sein, gemessen an der Last?' } },
        { text: { en: '3 % of the supply voltage may drop across them, 97 % across the load: $2R \\le \\frac{0.03}{0.97} R_L$.', de: 'An ihnen dürfen 3 % der Versorgungsspannung abfallen, an der Last 97 %: $2R \\le \\frac{0{,}03}{0{,}97} R_L$.' }, card: 'line' },
        { text: { en: '$A \\ge \\frac{2 \\rho l}{\\frac{0.03}{0.97} R_L}$; take the next cross-section up.', de: '$A \\ge \\frac{2 \\rho l}{\\frac{0{,}03}{0{,}97} R_L}$; nimm den nächstgrößeren Querschnitt.' } },
      ],
      solution: { en: 'The smallest cross-section of at least $\\frac{2 \\rho l \\cdot 0.97}{0.03 \\cdot R_L}$.', de: 'Der kleinste Querschnitt von mindestens $\\frac{2 \\rho l \\cdot 0{,}97}{0{,}03 \\cdot R_L}$.' },
    }),
  );
  sheet.parts.push({ title: { en: 'c) Working with the cable', de: 'c) Mit dem Kabel arbeiten' }, task: tasks[2], stations });
  return sheet;
}

export const LINE: WorksheetGenerator = {
  id: 'line',
  family: 'B3',
  title: { en: 'Line resistance and voltage drop', de: 'Leitungswiderstand und Spannungsabfall' },
  summary: { en: 'Why long, thin cables lose voltage, and which cross-section a load needs.', de: 'Warum lange, dünne Leitungen Spannung kosten, und welchen Querschnitt ein Verbraucher braucht.' },
  given: GIVEN,
  make: makeLine,
};
