import { circuitKit } from '@quantus/circuit/kit';
import { frameLayouts } from '@quantus/schematic/frames';
import { loop, part, series, type LaidFrame } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, engine, isNice, ohms, significant, stepped, volts } from '../generate/values';
import type { Localized } from '../texts';
import type { Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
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
   * (`object`), what a voltmeter is put to (`at`), and the load as subject.
   */
  names: Record<Language, { source: string; object: string; at: string; load: string }>;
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
      en: { source: 'the leisure battery', object: 'the leisure battery', at: 'at the leisure battery', load: 'the fridge' },
      de: { source: 'die Bordbatterie', object: 'die Bordbatterie', at: 'an der Bordbatterie', load: 'der Kühlschrank' },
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
      en: { source: 'the battery pack', object: 'the battery pack', at: 'at the battery pack', load: 'the motor' },
      de: { source: 'der Akku', object: 'den Akku', at: 'am Akku', load: 'der Motor' },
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
      en: { source: 'the car battery', object: 'the car battery', at: 'at the car battery', load: 'the starter motor' },
      de: { source: 'die Autobatterie', object: 'die Autobatterie', at: 'an der Autobatterie', load: 'der Anlasser' },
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
      en: { source: 'the 9 V battery', object: 'the 9 V battery', at: 'at the 9 V battery', load: 'the radio' },
      de: { source: 'der 9-V-Block', object: 'den 9-V-Block', at: 'am 9-V-Block', load: 'das Radio' },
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
      en: { source: 'the battery', object: 'the battery', at: 'at the battery', load: 'the motor' },
      de: { source: 'der Akku', object: 'den Akku', at: 'am Akku', load: 'der Motor' },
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
    intro: {
      en: 'Work it out yourself and check every step here. Help comes in stages: a thought prompt, then a hint, then the approach.',
      de: 'Löse die Aufgabe selbst und prüfe jeden Schritt hier. Hilfe gibt es in Stufen: erst ein Denkanstoß, dann ein Hinweis, dann der Ansatz.',
    },
    scenario: scenarioText(scenario, given, say),
    tasks: [
      { en: `Sketch an equivalent circuit of ${en.object}.`, de: `Skizzieren Sie ein Ersatzschaltbild für ${de.object}.` },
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
    caption: {
      en: 'Tap the label of a frame to see what it stands for.',
      de: 'Tippe auf die Beschriftung eines Rahmens, um zu sehen, wofür er steht.',
    },
    parts: [],
    further: [],
    cards: [],
  };
}

export const REAL_SOURCE: WorksheetGenerator = {
  id: 'real-source',
  family: 'B6',
  title: { en: 'Real voltage source', de: 'Reale Spannungsquelle' },
  given: GIVEN,
  make: makeRealSource,
};
