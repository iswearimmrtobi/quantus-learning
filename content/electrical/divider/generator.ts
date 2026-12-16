import { terminals, type EditorElement } from '@quantus/circuit/model';
import { frameAround, frameLayouts } from '@quantus/schematic/frames';
import { modelChoice, tendencyStation, valueStation, worked } from '@sdk/builders';
import { FRAME_KIT, loop, parallel, part, series, wireFor } from '@sdk/circuit';
import type { Random } from '@sdk/random';
import { amperes, drawUntil, engine, isNice, ohms, resistor, significant, stepped, volts } from '@sdk/values';
import { both, writer, type Both } from '@sdk/text';
import { defineGenerator } from '@sdk/model';
import type { Change, ChoiceOption, InfoCard, ModelOption, Station, Variant, Sheet, WorkingStep } from '@sdk/model';
import { buildStation, exploreStation, sliderStep, withoutWires } from '../building';
import { OHM, QUANTITIES, SERIES_CARD } from '../cards';
import { askedStation, CAPTION, givenStation, INTRO, ownStation, PLACEHOLDER } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * B8 Voltage and current divider: two resistors in series split the supply voltage; the output is
 * the voltage across the lower one. A volume knob, a temperature or a light sensor, a loaded
 * divider (whose load takes part of the current), level shifting. The task gives both resistors,
 * or the output voltage and the upper resistor.
 */

/** A divider as drawn: supply, upper and lower resistor, and a load across the lower one if any; ohms and volts. */
export interface Divider {
  u: number;
  r1: number;
  r2: number;
  rl?: number;
}

/** A7: a change to the divider, the text that tells it, a hint and the solution. */
interface Tendency {
  question: Both;
  changes: Change[];
  hint: Both;
  solution: Both;
}

/** Each scenario's supply and resistors, drawn: by scenario id. */
const DRAWS: Record<string, (random: Random) => Divider> = {
  volume: (random) => {
    const total = random.pick([1000, 4700, 10000, 22000, 47000]);
    const x = stepped(random, 0.2, 0.8, 0.1);
    return { u: random.pick([3.3, 5]), r1: significant((1 - x) * total, 12), r2: significant(x * total, 12) };
  },
  ntc: (random) => {
    return { u: random.pick([3.3, 5]), r1: resistor(random, 4700, 22000), r2: resistor(random, 2200, 33000) };
  },
  ldr: (random) => {
    return { u: 5, r1: resistor(random, 1000, 100000), r2: resistor(random, 4700, 47000) };
  },
  loaded: (random) => {
    const r = resistor(random, 1000, 10000);
    return { u: 12, r1: r, r2: random.pick([r, resistor(random, 1000, 10000)]), rl: resistor(random, 2200, 47000) };
  },
  level: (random) => {
    return { u: 5, r1: resistor(random, 1000, 4700), r2: resistor(random, 1800, 10000) };
  },
};

/** A7: what changes in each scenario, as the change to the circuit and the text that tells it: by scenario id. */
const TENDENCIES: Record<string, (d: Divider) => Tendency> = {
  volume: (d) => ({
    question: {
      en: 'The knob is turned up: the wiper moves so that $R_2$ grows by as much as $R_1$ shrinks. Does each quantity rise, fall or stay?',
      de: 'Der Regler wird aufgedreht: Der Schleifer wandert, sodass $R_2$ um so viel wächst, wie $R_1$ schrumpft. Steigt, sinkt oder bleibt jede Größe?',
    },
    changes: [
      { part: 'R1', set: { r: engine(ohms(significant(d.r1 * 0.5, 12))) } },
      { part: 'R2', set: { r: engine(ohms(significant(d.r2 + d.r1 * 0.5, 12))) } },
    ],
    hint: { en: 'The track as a whole stays: the current stays. The larger share of the voltage drops across the lower part.', de: 'Die Bahn als Ganzes bleibt: Der Strom bleibt. Am unteren Teil fällt der größere Anteil der Spannung ab.' },
    solution: { en: 'The current stays; $U_2$ rises and $U_1$ falls.', de: 'Der Strom bleibt; $U_2$ steigt und $U_1$ sinkt.' },
  }),
  ntc: (d) => ({
    question: {
      en: 'It gets warmer, and the NTC’s resistance halves. Does each quantity rise, fall or stay?',
      de: 'Es wird wärmer, und der Widerstand des NTC halbiert sich. Steigt, sinkt oder bleibt jede Größe?',
    },
    changes: [{ part: 'R2', set: { r: engine(ohms(significant(d.r2 / 2, 12))) } }],
    hint: { en: 'A smaller share of the voltage drops across a smaller $R_2$, and it lets more current through.', de: 'An einem kleineren $R_2$ fällt ein kleinerer Teil der Spannung ab, und es lässt mehr Strom durch.' },
    solution: { en: 'The current rises; $U_2$ falls and $U_1$ rises.', de: 'Der Strom steigt; $U_2$ sinkt und $U_1$ steigt.' },
  }),
  ldr: (d) => ({
    question: {
      en: 'Dusk falls, and the LDR’s resistance grows to four times. Does each quantity rise, fall or stay?',
      de: 'Es dämmert, und der Widerstand des LDR wächst auf das Vierfache. Steigt, sinkt oder bleibt jede Größe?',
    },
    changes: [{ part: 'R1', set: { r: engine(ohms(4 * d.r1)) } }],
    hint: { en: 'A larger share of the voltage drops across a larger $R_1$, and it lets less current through.', de: 'An einem größeren $R_1$ fällt ein größerer Teil der Spannung ab, und es lässt weniger Strom durch.' },
    solution: { en: 'The current falls; $U_1$ rises and $U_2$ falls.', de: 'Der Strom sinkt; $U_1$ steigt und $U_2$ sinkt.' },
  }),
  loaded: () => ({
    question: {
      en: 'The device $R_L$ is unplugged. Does each quantity rise, fall or stay?',
      de: 'Das Gerät $R_L$ wird abgesteckt. Steigt, sinkt oder bleibt jede Größe?',
    },
    changes: [{ part: 'RL', remove: true }],
    hint: {
      en: 'Without $R_L$ the lower part is $R_2$ alone, larger than $R_2$ and $R_L$ in parallel.',
      de: 'Ohne $R_L$ ist der untere Teil $R_2$ allein, größer als $R_2$ und $R_L$ parallel.',
    },
    solution: { en: 'The current falls; $U_2$ rises back to the unloaded value, and $U_1$ falls.', de: 'Der Strom sinkt; $U_2$ steigt auf den unbelasteten Wert, und $U_1$ sinkt.' },
  }),
  level: (d) => ({
    question: {
      en: 'For a safer margin, $R_1$ is swapped for one twice as large. Does each quantity rise, fall or stay?',
      de: 'Für mehr Reserve wird $R_1$ gegen einen doppelt so großen getauscht. Steigt, sinkt oder bleibt jede Größe?',
    },
    changes: [{ part: 'R1', set: { r: engine(ohms(2 * d.r1)) } }],
    hint: { en: 'A larger share of the $5\\,\\mathrm{V}$ drops across a larger $R_1$.', de: 'An einem größeren $R_1$ fällt ein größerer Teil der $5\\,\\mathrm{V}$ ab.' },
    solution: { en: 'The current falls; $U_1$ rises and the signal $U_2$ falls.', de: 'Der Strom sinkt; $U_1$ steigt, und das Signal $U_2$ sinkt.' },
  }),
};

/** What the task gives: both resistors, or the output voltage and the upper resistor. */
export const GIVEN: Variant[] = [
  { id: 'resistances', label: { en: 'Supply voltage and resistors', de: 'Versorgungsspannung und Widerstände' } },
  { id: 'output', label: { en: 'Output voltage and the upper resistor', de: 'Ausgangsspannung und oberer Widerstand' } },
];

export const SOURCE = 'U';

/** The resistance of the lower half: $R_2$, or $R_2$ with the load in parallel. */
const lower = (d: Divider) => (d.rl ? (d.r2 * d.rl) / (d.r2 + d.rl) : d.r2);
/** The output voltage, across $R_2$. */
export const outputOf = (d: Divider) => significant((d.u * lower(d)) / (d.r1 + lower(d)), 12);

/**
 * Draws a divider whose output is a sensible share of the supply (a tenth to nine tenths), and
 * where the scenario says so, in its range (a level shifter's within what the input takes). With
 * the output given, it must have few digits; the lower resistor is then worked out from it.
 */
export function drawDivider(random: Random, scenario: Scenario, given: string): Divider & { exact: { r2: string } } {
  return drawUntil(
    () => {
      const d = DRAWS[scenario.id](random);
      if (given !== 'output') return { ...d, exact: { r2: engine(ohms(d.r2)) } };
      // The output is given to a tenth of a volt; the lower resistor is what gives exactly that.
      const u2 = significant(Math.round(outputOf(d) * 10) / 10, 12);
      const rp = `\\frac{${u2}\\cdot ${d.r1}}{${significant(d.u - u2, 12)}}`;
      const lowerValue = (u2 * d.r1) / (d.u - u2);
      const r2 = d.rl ? (lowerValue * d.rl) / (d.rl - lowerValue) : lowerValue;
      const exact = d.rl ? `\\frac{1}{\\frac{1}{${rp}} - \\frac{1}{${d.rl}}}\\Omega` : `${rp}\\Omega`;
      return { ...d, r2: significant(r2, 12), exact: { r2: exact } };
    },
    (d) => {
      const share = outputOf(d) / d.u;
      const [low, high] = scenario.output ?? [0, Infinity];
      return (
        d.r2 > 0 && share > 0.1 && share < 0.9 && outputOf(d) >= low && outputOf(d) <= high && (given !== 'output' || isNice(outputOf(d), 3))
      );
    },
  );
}

/** A1: the divider, and two that do not divide: one resistor alone, a wire in place of the other. */
function models(random: Random, inside: EditorElement[], frameTerminals: ModelOption['terminals'], loaded: boolean): ModelOption[] {
  const [r1, r2] = [inside.find((e) => e.id === 'R1')!, inside.find((e) => e.id === 'R2')!];
  return modelChoice(random, inside, frameTerminals, [
    {
      id: 'divider',
      label: { en: '$R_1$ and $R_2$ in series, the output across $R_2$', de: '$R_1$ und $R_2$ in Reihe, abgegriffen an $R_2$' },
      right: true,
    },
    {
      id: 'lower-only',
      label: { en: '$R_2$ alone', de: '$R_2$ allein' },
      swaps: [[r1, wireFor(r1, 'W1x')]],
      why: {
        en: `Then the output is joined straight to the supply: it always shows the full supply voltage${loaded ? '' : ', whatever $R_2$ is'}. Nothing divides it.`,
        de: `Dann hängt der Ausgang direkt an der Versorgung: Er zeigt immer die volle Versorgungsspannung${loaded ? '' : ', egal wie groß $R_2$ ist'}. Nichts teilt sie.`,
      },
    },
    {
      id: 'upper-only',
      label: { en: '$R_1$ alone, a wire in place of $R_2$', de: '$R_1$ allein, ein Draht statt $R_2$' },
      swaps: [[r2, wireFor(r2, 'W2x')]],
      why: {
        en: 'A wire has no voltage across it: the output would always show $0\\,\\mathrm{V}$.',
        de: 'An einem Draht liegt keine Spannung: Der Ausgang zeigte immer $0\\,\\mathrm{V}$.',
      },
    },
  ], 3);
}

/**
 * The working of the divider's stations: the lower half (with the load in parallel), the output,
 * the current; with the output given, the lower resistor from it.
 */
function dividerWorking(d: Divider) {
  const names = { U: 'U', R1: 'R_1', R2: 'R_2', RL: 'R_L', Rp: 'R_2 \\parallel R_L', U2: 'U_2', I1: 'I_1', IL: 'I_L', Un: "U'", U2n: "U_2'" };
  const line = (quantity: string, formula: string, values: Parameters<typeof worked>[2] = {}): WorkingStep => worked(quantity, formula, values, { names });
  const [u, r1, r2, rl] = [volts(d.u), ohms(d.r1), ohms(d.r2), ohms(d.rl ?? 0)];
  const output: WorkingStep[] = d.rl
    ? [line('Rp', '\\frac{\\sym{R2} \\cdot \\sym{RL}}{\\sym{R2} + \\sym{RL}}', { R2: r2, RL: rl }), line('U2', '\\sym{U} \\cdot \\frac{\\sym{Rp}}{\\sym{R1} + \\sym{Rp}}', { U: u, R1: r1 })]
    : [line('U2', '\\sym{U} \\cdot \\frac{\\sym{R2}}{\\sym{R1} + \\sym{R2}}', { U: u, R1: r1, R2: r2 })];
  /** With the output given, it is put in; else worked out first. */
  const current = (outputGiven: boolean): WorkingStep[] => [
    ...(outputGiven ? [] : output),
    line('I1', '\\frac{\\sym{U} - \\sym{U2}}{\\sym{R1}}', { U: u, R1: r1, ...(outputGiven ? { U2: volts(outputOf(d)) } : {}) }),
  ];
  return {
    output,
    current,
    lower: [
      ...current(true),
      d.rl
        ? line('R2', '\\frac{\\sym{U2}}{\\sym{I1} - \\frac{\\sym{U2}}{\\sym{RL}}}', { U2: volts(outputOf(d)), RL: rl })
        : line('R2', '\\frac{\\sym{U2}}{\\sym{I1}}', { U2: volts(outputOf(d)) }),
    ],
    load: [...output, line('IL', '\\frac{\\sym{U2}}{\\sym{RL}}', { RL: rl })],
    /** A19: the lower resistor that gives the output `target`; with the load, from the lower half. */
    explore: (target: number): WorkingStep[] => {
      const values = { U: u, R1: r1, U2: volts(target) };
      const half = '\\sym{R1} \\cdot \\frac{\\sym{U2}}{\\sym{U} - \\sym{U2}}';
      return d.rl ? [line('Rp', half, values), line('R2', '\\frac{1}{\\frac{1}{\\sym{Rp}} - \\frac{1}{\\sym{RL}}}', { RL: rl })] : [line('R2', half, values)];
    },
    /** A higher supply: the output keeps its share. */
    supply: (outputGiven: boolean, higher: number): WorkingStep[] => [
      ...(outputGiven ? [] : output),
      line('U2n', '\\sym{U2} \\cdot \\frac{\\sym{Un}}{\\sym{U}}', { U: u, Un: volts(higher), ...(outputGiven ? { U2: volts(outputOf(d)) } : {}) }),
    ],
  };
}

/** The value stations as the variant asks: the output and the current, or the lower resistor. */
function calculations(d: Divider, given: string): Station[] {
  const lowerHalf = d.rl ? 'R_2 \\parallel R_L' : 'R_2';
  const working = dividerWorking(d);
  const output = valueStation({
    id: 'output',
    title: { en: 'Output voltage $U_2$', de: 'Ausgangsspannung $U_2$' },
    question: { en: 'What voltage is across $R_2$?', de: 'Welche Spannung liegt an $R_2$?' },
    check: { part: 'R2', quantity: 'voltage' },
    after: ['model'],
    onFigure: true,
    cards: ['divider'],
    caption: { en: 'Follow the supply voltage down through $R_1$ and $R_2$.', de: 'Verfolge die Versorgungsspannung abwärts durch $R_1$ und $R_2$.' },
    hints: [
      { en: 'How do two resistors in series share a voltage?', de: 'Wie teilen sich zwei Widerstände in Reihe eine Spannung?' },
      {
        text: d.rl
          ? { en: 'In the ratio of their resistances; below, $R_2$ and $R_L$ in parallel act as one.', de: 'Im Verhältnis ihrer Widerstände; unten wirken $R_2$ und $R_L$ parallel wie einer.' }
          : { en: 'In the ratio of their resistances.', de: 'Im Verhältnis ihrer Widerstände.' },
        card: d.rl ? 'loaded-divider' : 'divider',
      },
      both(`$U_2 = U \\cdot \\frac{${lowerHalf}}{R_1 + ${lowerHalf}}$`),
    ],
    working: working.output,
  });
  const current = valueStation({
    id: 'current',
    title: { en: 'Current through $R_1$', de: 'Strom durch $R_1$' },
    question: { en: 'What current flows through $R_1$?', de: 'Welcher Strom fließt durch $R_1$?' },
    check: { part: 'R1', quantity: 'current' },
    placeholder: '2.5mA',
    after: [given === 'output' ? 'model' : 'output'],
    cards: ['ohm'],
    hints: [
      { en: 'What voltage is across $R_1$?', de: 'Welche Spannung liegt an $R_1$?' },
      { text: { en: 'What does not drop across the output: $U_1 = U - U_2$.', de: 'Was nicht am Ausgang abfällt: $U_1 = U - U_2$.' }, card: 'series' },
      { text: both('$I_1 = \\frac{U - U_2}{R_1}$'), card: 'ohm' },
    ],
    solution: both('$I_1 = \\frac{U - U_2}{R_1}$'),
    working: working.current(given === 'output'),
  });
  if (given === 'output')
    return [
      current,
      valueStation({
        id: 'lower',
        title: { en: 'Lower resistor $R_2$', de: 'Unterer Widerstand $R_2$' },
        question: { en: 'What resistance must $R_2$ have?', de: 'Welchen Widerstand muss $R_2$ haben?' },
        check: { part: 'R2', quantity: 'resistance' },
        after: ['current'],
        cards: ['divider'],
        hints: d.rl
          ? [
              { text: { en: 'What current flows through $R_2$?', de: 'Welcher Strom fließt durch $R_2$?' } },
              { text: { en: 'The current from $R_1$ splits between $R_2$ and $R_L$.', de: 'Der Strom aus $R_1$ teilt sich auf $R_2$ und $R_L$ auf.' }, card: 'loaded-divider' },
              { text: both('$R_2 = \\frac{U_2}{I_1 - \\frac{U_2}{R_L}}$') },
            ]
          : [
              { text: { en: 'What current flows through $R_2$?', de: 'Welcher Strom fließt durch $R_2$?' } },
              { text: { en: 'In series, the same as through $R_1$.', de: 'In Reihe derselbe wie durch $R_1$.' }, card: 'series' },
              { text: both('$R_2 = \\frac{U_2}{I_1}$') },
            ],
        solution: both(d.rl ? '$R_2 = \\frac{U_2}{I_1 - \\frac{U_2}{R_L}}$' : '$R_2 = \\frac{U_2}{I_1}$'),
        working: working.lower,
      }),
    ];
  const stations = [output, current];
  if (d.rl)
    stations.push(valueStation({
      id: 'load-current',
      title: { en: 'Current through $R_L$', de: 'Strom durch $R_L$' },
      question: { en: 'What share of the current goes through the device $R_L$?', de: 'Welcher Teil des Stroms fließt durch das Gerät $R_L$?' },
      check: { part: 'RL', quantity: 'current' },
      placeholder: '2.5mA',
      after: ['output'],
      cards: ['loaded-divider'],
      hints: [
        { en: 'What voltage is across $R_L$?', de: 'Welche Spannung liegt an $R_L$?' },
        { text: { en: 'The output voltage, as across $R_2$.', de: 'Die Ausgangsspannung, wie an $R_2$.' }, card: 'loaded-divider' },
        both('$I_L = \\frac{U_2}{R_L}$'),
      ],
      working: working.load,
    }));
  return stations;
}

export function makeDivider(random: Random, given: string, scenario: Scenario): Sheet {
  const d = drawDivider(random, scenario, given);
  const say = writer({ u: volts(d.u), r1: ohms(d.r1), r2: ohms(d.r2), rl: ohms(d.rl ?? 0), u2: volts(outputOf(d)) });
  const upper = part({ id: 'R1', kind: 'resistor', r: engine(ohms(d.r1)) });
  const r2 = part({ id: 'R2', kind: 'resistor', r: d.exact.r2 });
  // The load side is drawn from the bottom up: R2 first, so that R1 is on top, at the supply's plus.
  const load = d.rl ? series([parallel([r2, part({ id: 'RL', kind: 'resistor', r: engine(ohms(d.rl)) })]), upper]) : series([r2, upper]);
  const circuit = loop(part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(d.u)) }, { id: 'source' }), load);
  // The divider is what lies on the line of R1 and R2, between them: the load's branch stays outside.
  const r1At = circuit.elements.find((e) => e.id === 'R1')!;
  const ends = ['R1', 'R2'].flatMap((id) => Object.values(terminals(circuit.elements.find((e) => e.id === id)!)).map((p) => p!.y));
  const [top, bottom] = [Math.min(...ends), Math.max(...ends)];
  const onLine = (e: EditorElement) =>
    Object.values(terminals(e)).every((p) => p!.x === r1At.x && p!.y >= top && p!.y <= bottom);
  const members = circuit.elements.filter(onLine).map((e) => e.id);
  const around = frameAround(circuit.elements, members, FRAME_KIT, '', []);
  const [laid] = frameLayouts([around], circuit.elements, FRAME_KIT);
  const inside = circuit.elements.filter((e) => members.includes(e.id));
  const tendency = TENDENCIES[scenario.id](d);
  const resistorsText = say(
    (v) => `$R_1 = ${v.r1}$, $R_2 = ${v.r2}$${d.rl ? `, $R_L = ${v.rl}$` : ''}`,
    (v) => `$R_1 = ${v.r1}$, $R_2 = ${v.r2}$${d.rl ? `, $R_L = ${v.rl}$` : ''}`,
  );
  const outputText = say(
    (v) => `$R_1 = ${v.r1}$${d.rl ? `, $R_L = ${v.rl}$` : ''}; the output is to be $U_2 = ${v.u2}$`,
    (v) => `$R_1 = ${v.r1}$${d.rl ? `, $R_L = ${v.rl}$` : ''}; am Ausgang sollen $U_2 = ${v.u2}$ liegen`,
  );
  const known = given === 'output' ? outputText : resistorsText;
  const supply = say(
    (v) => v.u,
    (v) => v.u,
  );

  const stations = calculations(d, given);
  // The sub-tasks as on paper, each under its part.
  const tasks: Both[] = [
    { en: 'Draw the divider.', de: 'Zeichnen Sie den Teiler.' },
    given === 'output'
      ? { en: 'Calculate the current through $R_1$ and the resistance $R_2$ must have.', de: 'Berechnen Sie den Strom durch $R_1$ und den nötigen Widerstand $R_2$.' }
      : {
          en: `Calculate the output voltage $U_2$ and the current through $R_1$${d.rl ? ', and the current through $R_L$' : ''}.`,
          de: `Berechnen Sie die Ausgangsspannung $U_2$ und den Strom durch $R_1$${d.rl ? ', sowie den Strom durch $R_L$' : ''}.`,
        },
  ];
  const sheet: Sheet = {
    intro: INTRO,
    scenario: {
      en: `${scenario.setting.en} Supply: $U = ${supply.en}$; ${known.en}.`,
      de: `${scenario.setting.de} Versorgung: $U = ${supply.de}$; ${known.de}.`,
    },
    figure: {
      kind: 'circuit',
      circuit: circuit.elements.filter((e) => !members.includes(e.id)),
      // The output voltage the text gives leaves R2 to work out.
      ...(given === 'output' ? { open: ['R2'] } : {}),
      frames: [
        { ...circuit.frames.find((f) => f.id === 'source')!, label: { en: 'Supply', de: 'Versorgung' } },
        { id: 'divider', label: scenario.label, members: [], terminals: [], closed: true, box: laid.rect },
      ],
      frameCards: { source: 'divider', divider: d.rl ? 'loaded-divider' : 'divider' },
      caption: CAPTION,
    },
    parts: [
      {
        title: { en: 'a) The divider', de: 'a) Der Teiler' },
        task: tasks[0],
        stations: [
          givenStation([
            { id: 'U', symbol: 'U', value: supply },
            { id: 'R1', symbol: 'R_1', value: say.value('r1') },
            given === 'output' ? { id: 'U2', symbol: 'U_2', names: ['U_2', 'U_a'], value: say.value('u2') } : { id: 'R2', symbol: 'R_2', value: say.value('r2') },
            ...(d.rl ? [{ id: 'RL', symbol: 'R_L', value: say.value('rl') }] : []),
          ]),
          askedStation(
            given === 'output'
              ? [
                  { id: 'I1', symbol: 'I_1' },
                  { id: 'R2', symbol: 'R_2' },
                ]
              : [{ id: 'U2', symbol: 'U_2', names: ['U_2', 'U_a'] }, { id: 'I1', symbol: 'I_1' }, ...(d.rl ? [{ id: 'IL', symbol: 'I_L' }] : [])],
            ['given'],
          ),
          {
            id: 'model',
            kind: 'A1',
            title: { en: 'What divides the voltage?', de: 'Was teilt die Spannung?' },
            question: { en: `The frame “${scenario.label.en}” is still empty. Which circuit fits?`, de: `Der Rahmen „${scenario.label.de}“ ist noch leer. Welche Schaltung passt?` },
            check: { type: 'model', frame: 'divider', options: models(random, inside, around.terminals, !!d.rl) },
            caption: { en: 'Choose in “What divides the voltage?” what goes into the frame “?”.', de: 'Wähle in „Was teilt die Spannung?“, was in den Rahmen „?“ gehört.' },
            cards: ['divider'],
            hints: [
              { text: { en: 'The output should be a part of the supply voltage, not all of it and not none.', de: 'Am Ausgang soll ein Teil der Versorgungsspannung liegen, nicht alles und nicht nichts.' } },
              { text: { en: 'Two resistors in series share the voltage between them.', de: 'Zwei Widerstände in Reihe teilen sich die Spannung.' }, card: 'series' },
              { text: { en: 'The output is taken across the lower one.', de: 'Abgegriffen wird am unteren.' }, card: 'divider' },
            ],
            solution: { en: '$R_1$ and $R_2$ in series; the output is the voltage across $R_2$.', de: '$R_1$ und $R_2$ in Reihe; der Ausgang ist die Spannung an $R_2$.' },
          },
        ],
      },
      { title: { en: 'b) Calculation', de: 'b) Berechnung' }, task: tasks[1], stations: [...stations, ownStation(['model'])] },
      {
        title: { en: 'c) A change', de: 'c) Eine Änderung' },
        stations: [
          tendencyStation(random, {
            question: tendency.question,
            changes: tendency.changes,
            quantities: [
                { id: 'I', symbol: 'I_1', part: 'R1', quantity: 'current' as const },
                { id: 'U1', symbol: 'U_1', part: 'R1', quantity: 'voltage' as const },
                { id: 'U2', symbol: 'U_2', part: 'R2', quantity: 'voltage' as const },
              ],
            after: ['model'],
            cards: ['divider'],
            hints: [
              { en: 'What happens to the total resistance, and so to the current?', de: 'Was passiert mit dem Gesamtwiderstand, und damit mit dem Strom?' },
              { text: tendency.hint, card: 'divider' },
              { en: '$U_1 + U_2 = U$: what one gains, the other loses.', de: '$U_1 + U_2 = U$: Was der eine gewinnt, verliert der andere.' },
            ],
            solution: tendency.solution,
          }),
        ],
      },
    ],
    further: [
      valueStation({
        id: 'supply',
        kind: 'A22',
        title: { en: 'A higher supply', de: 'Eine höhere Versorgung' },
        question: writer({ u: volts(significant(d.u * 1.5, 12)) })(
          (v) => `The supply is raised to $${v.u}$. Which voltage lies across $R_2$ now?`,
          (v) => `Die Versorgung wird auf $${v.u}$ erhöht. Welche Spannung liegt jetzt an $R_2$?`,
        ),
        check: { part: 'R2', quantity: 'voltage', changes: [{ part: SOURCE, set: { u: engine(volts(significant(d.u * 1.5, 12))) } }] },
        after: ['model'],
        cards: ['divider'],
        hints: [
          { en: 'Does the ratio of the divider change?', de: 'Ändert sich das Verhältnis des Teilers?' },
          { text: { en: 'No: the resistors stay, so the output keeps its share of the supply.', de: 'Nein: Die Widerstände bleiben, also behält der Ausgang seinen Anteil an der Versorgung.' }, card: 'divider' },
          { en: 'One and a half times the supply, one and a half times the output.', de: 'Bei anderthalbfacher Versorgung ist auch der Ausgang anderthalbmal so groß.' },
        ],
        solution: { en: 'The output grows in proportion: $1.5 \\cdot U_2$.', de: 'Der Ausgang wächst im selben Verhältnis: $1{,}5 \\cdot U_2$.' },
        working: dividerWorking(d).supply(given === 'output', significant(d.u * 1.5, 12)),
      }),
    ],
    cards: [
      QUANTITIES,
      DIVIDER_CARD,
      LOADED_DIVIDER_CARD,
      SERIES_CARD,
      OHM,
    ],
  };
  // Drawn after the rest, so that a seed gives the stations above as it did before these came.
  sheet.parts.push({
    title: { en: 'd) Working with the circuit', de: 'd) Mit der Schaltung arbeiten' },
    stations: [buildDivider(random, d), exploreDivider(d, stations.map((s) => s.id))],
  });
  return sheet;
}

export const DIVIDER_CARD: InfoCard = {
  id: 'divider',
  title: { en: 'Voltage divider', de: 'Spannungsteiler' },
  body: [
    {
      en: 'Two resistors in series share the supply voltage in the ratio of their resistances. The output is the voltage across the lower one.',
      de: 'Zwei Widerstände in Reihe teilen sich die Versorgungsspannung im Verhältnis ihrer Widerstände. Der Ausgang ist die Spannung am unteren.',
    },
    {
      en: 'A sensor whose resistance changes (an NTC with heat, an LDR with light) turns into a voltage a microcontroller can read this way.',
      de: 'Ein Sensor, dessen Widerstand sich ändert (ein NTC mit der Wärme, ein LDR mit dem Licht), wird so zu einer Spannung, die ein Mikrocontroller lesen kann.',
    },
  ],
  formula: 'U_2 = U \\cdot \\frac{R_2}{R_1 + R_2} \\qquad \\frac{U_1}{U_2} = \\frac{R_1}{R_2}',
  symbols: [
    { symbol: 'U', name: { en: 'supply voltage', de: 'Versorgungsspannung' }, unit: '\\mathrm{V}' },
    { symbol: 'U_2', name: { en: 'output voltage', de: 'Ausgangsspannung' }, unit: '\\mathrm{V}' },
    { symbol: 'R_1', name: { en: 'upper resistor', de: 'oberer Widerstand' }, unit: '\\Omega' },
    { symbol: 'R_2', name: { en: 'lower resistor', de: 'unterer Widerstand' }, unit: '\\Omega' },
  ],
  more: [
    {
      en: 'The output depends only on the ratio of $R_1$ and $R_2$, not on their size: $1\\,\\mathrm{k\\Omega}$ and $3\\,\\mathrm{k\\Omega}$ divide like $10\\,\\mathrm{k\\Omega}$ and $30\\,\\mathrm{k\\Omega}$. Larger resistors draw less current, but sag more under a load.',
      de: 'Der Ausgang hängt nur vom Verhältnis von $R_1$ und $R_2$ ab, nicht von ihrer Größe: $1\\,\\mathrm{k\\Omega}$ und $3\\,\\mathrm{k\\Omega}$ teilen wie $10\\,\\mathrm{k\\Omega}$ und $30\\,\\mathrm{k\\Omega}$. Größere Widerstände ziehen weniger Strom, geben unter Last aber stärker nach.',
    },
  ],
  example: {
    en: '$U = 12\\,\\mathrm{V}$, $R_1 = 4.7\\,\\mathrm{k\\Omega}$, $R_2 = 2.2\\,\\mathrm{k\\Omega}$: $U_2 = 12\\,\\mathrm{V} \\cdot \\frac{2.2}{6.9} \\approx 3.83\\,\\mathrm{V}$.',
    de: '$U = 12\\,\\mathrm{V}$, $R_1 = 4{,}7\\,\\mathrm{k\\Omega}$, $R_2 = 2{,}2\\,\\mathrm{k\\Omega}$: $U_2 = 12\\,\\mathrm{V} \\cdot \\frac{2{,}2}{6{,}9} \\approx 3{,}83\\,\\mathrm{V}$.',
  },
  figure: { elements: loop(part({ id: 'U', kind: 'voltageSource', u: '10V' }), series([part({ id: 'R2', kind: 'resistor', r: '1k\\Omega' }), part({ id: 'R1', kind: 'resistor', r: '1k\\Omega' })])).elements },
};

export const LOADED_DIVIDER_CARD: InfoCard = {
  id: 'loaded-divider',
  title: { en: 'Loaded divider and current divider', de: 'Belasteter Teiler und Stromteiler' },
  body: [
    {
      en: 'A load $R_L$ across the output lies in parallel with $R_2$: together they are smaller than $R_2$, so the output sags. The larger $R_L$ against $R_2$, the less it sags.',
      de: 'Eine Last $R_L$ am Ausgang liegt parallel zu $R_2$: Zusammen sind sie kleiner als $R_2$, also sinkt die Ausgangsspannung. Je größer $R_L$ gegenüber $R_2$, desto weniger sinkt sie.',
    },
    {
      en: 'The current from $R_1$ splits between $R_2$ and $R_L$ in the inverse ratio of their resistances: more flows through the smaller one. That is the current divider.',
      de: 'Der Strom aus $R_1$ teilt sich auf $R_2$ und $R_L$ im umgekehrten Verhältnis ihrer Widerstände auf: Durch den kleineren fließt mehr. Das ist der Stromteiler.',
    },
  ],
  formula: 'U_2 = U \\cdot \\frac{R_2 \\parallel R_L}{R_1 + R_2 \\parallel R_L} \\qquad \\frac{I_2}{I_L} = \\frac{R_L}{R_2}',
  symbols: [
    { symbol: 'R_L', name: { en: 'load', de: 'Last' }, unit: '\\Omega' },
    { symbol: 'R_2 \\parallel R_L', name: { en: '$R_2$ and the load in parallel', de: '$R_2$ und die Last parallel' }, unit: '\\Omega' },
  ],
  more: [
    {
      en: 'A load of at least ten times $R_2$ lowers the output by less than a tenth.',
      de: 'Eine Last von mindestens dem Zehnfachen von $R_2$ senkt den Ausgang um weniger als ein Zehntel.',
    },
  ],
  example: {
    en: '$U = 10\\,\\mathrm{V}$, $R_1 = R_2 = 1\\,\\mathrm{k\\Omega}$, $R_L = 10\\,\\mathrm{k\\Omega}$: $R_2 \\parallel R_L \\approx 909\\,\\Omega$, so $U_2 \\approx 4.76\\,\\mathrm{V}$ in place of $5\\,\\mathrm{V}$.',
    de: '$U = 10\\,\\mathrm{V}$, $R_1 = R_2 = 1\\,\\mathrm{k\\Omega}$, $R_L = 10\\,\\mathrm{k\\Omega}$: $R_2 \\parallel R_L \\approx 909\\,\\Omega$, also $U_2 \\approx 4{,}76\\,\\mathrm{V}$ statt $5\\,\\mathrm{V}$.',
  },
  figure: {
    elements: loop(
      part({ id: 'U', kind: 'voltageSource', u: '10V' }),
      series([parallel([part({ id: 'R2', kind: 'resistor', r: '1k\\Omega' }), part({ id: 'RL', kind: 'resistor', r: '10k\\Omega' })]), part({ id: 'R1', kind: 'resistor', r: '1k\\Omega' })]),
    ).elements,
  },
};

/** The input a divider without a load of its own feeds: a microcontroller's or a meter's, ohms. */
const INPUT = 10e6;

/** The divider drawn as a circuit of its own: supply, R1 on top, R2 below with the load across it. */
function dividerCircuit(d: Divider, r2: string, swap = false) {
  const rl = part({ id: 'RL', kind: 'resistor', r: engine(ohms(d.rl ?? INPUT)) });
  const [top, bottom] = swap
    ? [part({ id: 'R2', kind: 'resistor', r: r2 }), part({ id: 'R1', kind: 'resistor', r: engine(ohms(d.r1)) })]
    : [part({ id: 'R1', kind: 'resistor', r: engine(ohms(d.r1)) }), part({ id: 'R2', kind: 'resistor', r: r2 })];
  return loop(part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(d.u)) }), series([parallel([bottom, rl]), top])).elements;
}

/**
 * A15: a divider built to the task's output, into the load it feeds, drawing no more than twice
 * the current the task's divider draws. Off a desktop, the one that does is chosen.
 */
function buildDivider(random: Random, d: Divider & { exact: { r2: string } }): Station {
  const example = dividerCircuit(d, d.exact.r2);
  // The output asked to three digits, which the task's divider meets well within the 2 %.
  const output = significant(outputOf(d), 3);
  const current = significant(d.u / (d.r1 + lower(d)), 12);
  const say = writer({ u2: volts(output), i: amperes(significant(2 * current, 2)), rl: ohms(d.rl ?? INPUT) });
  const supply = part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(d.u)) });
  const rl = part({ id: 'RL', kind: 'resistor', r: engine(ohms(d.rl ?? INPUT)) });
  const r1 = part({ id: 'R1', kind: 'resistor', r: engine(ohms(d.r1)) });
  const r2 = part({ id: 'R2', kind: 'resistor', r: d.exact.r2 });
  const equal = Math.abs(d.r1 - d.r2) < 1e-9 * d.r1;
  const options: ChoiceOption[] = [
    { id: 'divider', text: { en: '$R_1$ on top, $R_2$ below with $R_L$ across it', de: '$R_1$ oben, $R_2$ unten mit $R_L$ parallel dazu' }, picture: example, right: true },
    equal
      ? {
          id: 'no-upper',
          text: { en: '$R_2$ with $R_L$ across it, without $R_1$', de: '$R_2$ mit $R_L$ parallel dazu, ohne $R_1$' },
          picture: loop(supply, parallel([r2, rl])).elements,
          why: { en: 'Without $R_1$ nothing divides: $R_L$ has the full supply voltage across it.', de: 'Ohne $R_1$ teilt nichts: An $R_L$ liegt die volle Versorgungsspannung.' },
        }
      : {
          id: 'swapped',
          text: { en: '$R_2$ on top, $R_1$ below with $R_L$ across it', de: '$R_2$ oben, $R_1$ unten mit $R_L$ parallel dazu' },
          picture: dividerCircuit(d, d.exact.r2, true),
          why: { en: 'Then $R_L$ has the share of $R_1$ across it, not that of $R_2$.', de: 'Dann liegt an $R_L$ der Anteil von $R_1$, nicht der von $R_2$.' },
        },
    {
      id: 'across-supply',
      text: { en: '$R_L$ across the supply, beside $R_1$ and $R_2$', de: '$R_L$ direkt an der Versorgung, parallel zu $R_1$ und $R_2$' },
      picture: loop(supply, parallel([series([r2, r1]), rl])).elements,
      why: { en: 'Then $R_L$ has the full supply voltage across it; the divider beside it changes nothing.', de: 'Dann liegt an $R_L$ die volle Versorgungsspannung; der Teiler daneben ändert nichts.' },
    },
  ];
  const load = d.rl ? { en: 'the device $R_L$', de: 'dem Gerät $R_L$' } : say((v) => `the input it feeds, $R_L = ${v.rl}$`, (v) => `dem Eingang, den er speist, $R_L = ${v.rl}$`);
  return buildStation({
    id: 'build',
    title: { en: 'Build the divider', de: 'Den Teiler bauen' },
    question: {
      en: `Build a divider from the supply that gives ${load.en} the output voltage of the task. Choose the resistors yourself.`,
      de: `Baue aus der Versorgung einen Teiler, der ${load.de} die Ausgangsspannung der Aufgabe liefert. Die Widerstände wählst du selbst.`,
    },
    start: withoutWires(example).filter((e) => e.id === SOURCE || e.id === 'RL'),
    palette: ['resistor', 'wire'],
    requirements: [
      {
        part: 'RL',
        quantity: 'voltage',
        min: engine(volts(significant(output * 0.98, 12))),
        max: engine(volts(significant(output * 1.02, 12))),
        text: say((v) => `$R_L$ gets $U_2 = ${v.u2}$, to within 2 %.`, (v) => `An $R_L$ liegen $U_2 = ${v.u2}$, auf 2 % genau.`),
      },
      {
        part: SOURCE,
        quantity: 'current',
        max: engine(amperes(significant(2 * current, 2))),
        text: say((v) => `The supply gives at most $${v.i}$.`, (v) => `Die Versorgung gibt höchstens $${v.i}$ ab.`),
      },
    ],
    example,
    after: ['model'],
    cards: ['divider', 'loaded-divider'],
    hints: [
      { text: { en: 'Which ratio must the two halves have?', de: 'Welches Verhältnis müssen die beiden Hälften haben?' } },
      { text: { en: 'Below, $R_2$ and $R_L$ act together; above, the rest of the voltage drops across $R_1$.', de: 'Unten wirken $R_2$ und $R_L$ zusammen; oben fällt an $R_1$ der Rest der Spannung ab.' }, card: 'loaded-divider' },
      { text: { en: 'Choose $R_1$, then $R_2 \\parallel R_L = R_1 \\cdot \\frac{U_2}{U - U_2}$.', de: 'Wähle $R_1$, dann ist $R_2 \\parallel R_L = R_1 \\cdot \\frac{U_2}{U - U_2}$.' } },
    ],
    solution: { en: 'For example the task’s own divider; any $R_1$ and $R_2$ in that ratio, not too small, do as well.', de: 'Zum Beispiel der Teiler der Aufgabe; jedes $R_1$ und $R_2$ in diesem Verhältnis, nicht zu klein, geht ebenso.' },
    choose: {
      question: { en: 'In which circuit is the output voltage of the task across $R_L$?', de: 'Bei welcher Schaltung liegt an $R_L$ die Ausgangsspannung der Aufgabe?' },
      options: random.shuffle(options),
    },
  });
}

/** Kilo-ohms as a plain number in a formula of the plot. */
const kilo = (r: number) => String(significant(r / 1000, 8));

/**
 * A19: $R_2$ on a slider, the output voltage plotted over it; the value of $R_2$ asked that gives
 * a round share of the supply. Once the calculation is done, as the figure then shows the values.
 */
function exploreDivider(d: Divider, after: string[]): Station {
  const shares = [0.5, 0.4, 0.3, 0.25, 0.2, 0.6];
  // The share of the supply asked: the first that a value of R2 reaches with the load across it.
  const f = shares.find((share) => !d.rl || (d.r1 * share) / (1 - share) < 0.8 * d.rl)!;
  const half = significant((d.r1 * f) / (1 - f), 12);
  const r2 = d.rl ? significant(1 / (1 / half - 1 / d.rl), 12) : half;
  const expected = d.rl
    ? `\\frac{1}{\\frac{${significant(1 - f, 12)}}{${d.r1}\\cdot ${f}} - \\frac{1}{${d.rl}}}\\,\\Omega`
    : `\\frac{${d.r1}\\cdot ${f}}{${significant(1 - f, 12)}}\\,\\Omega`;
  const max = Number((Math.max(3 * d.r1, 1.5 * r2, 1.2 * d.r2) / 1000).toPrecision(1));
  const top = Math.ceil(max / 10 ** Math.floor(Math.log10(max))) * 10 ** Math.floor(Math.log10(max));
  const step = sliderStep(0, top);
  const lowerLatex = d.rl ? `\\frac{${kilo(d.rl)} x}{x + ${kilo(d.rl)}}` : 'x';
  const target = writer({ u2: volts(significant(f * d.u, 12)) });
  return exploreStation({
    id: 'explore',
    title: { en: 'Turn $R_2$', de: '$R_2$ verstellen' },
    question: target(
      (v) => `Move the slider: the figure and the plot follow. At which $R_2$ does the output reach $U_2 = ${v.u2}$?`,
      (v) => `Bewege den Schieberegler: Schaltbild und Diagramm folgen ihm. Bei welchem $R_2$ erreicht der Ausgang $U_2 = ${v.u2}$?`,
    ),
    slider: { part: 'R2', field: 'r', symbol: 'R_2', unit: 'k\\Omega', min: step, max: top, step, start: Math.min(top, Math.max(step, Number((Math.round(d.r2 / 1000 / step) * step).toPrecision(6)))) },
    plot: {
      latex: `\\frac{${d.u}\\cdot ${lowerLatex}}{${kilo(d.r1)} + ${lowerLatex}}`,
      x: { symbol: 'R_2', unit: 'k\\Omega', min: 0, max: top },
      y: { symbol: 'U_2', unit: 'V', min: 0, max: d.u },
    },
    check: { expected, tolerance: 0.04 },
    placeholder: PLACEHOLDER.resistance,
    after,
    cards: ['divider', ...(d.rl ? ['loaded-divider'] : [])],
    hints: [
      { text: { en: 'Where does the curve cross the height asked?', de: 'Wo schneidet die Kurve die verlangte Höhe?' } },
      { text: { en: 'Read $R_2$ below that point, or move the slider until the figure shows it.', de: 'Lies $R_2$ unter diesem Punkt ab, oder bewege den Regler, bis das Schaltbild es zeigt.' } },
      d.rl
        ? { text: { en: 'Or work it out: $R_2 \\parallel R_L = R_1 \\cdot \\frac{U_2}{U - U_2}$.', de: 'Oder rechne: $R_2 \\parallel R_L = R_1 \\cdot \\frac{U_2}{U - U_2}$.' }, card: 'loaded-divider' }
        : { text: { en: 'Or work it out: $R_2 = R_1 \\cdot \\frac{U_2}{U - U_2}$.', de: 'Oder rechne: $R_2 = R_1 \\cdot \\frac{U_2}{U - U_2}$.' }, card: 'divider' },
    ],
    solution: d.rl
      ? { en: '$R_2 \\parallel R_L = R_1 \\cdot \\frac{U_2}{U - U_2}$, solved for $R_2$.', de: '$R_2 \\parallel R_L = R_1 \\cdot \\frac{U_2}{U - U_2}$, nach $R_2$ aufgelöst.' }
      : { en: '$R_2 = R_1 \\cdot \\frac{U_2}{U - U_2}$', de: '$R_2 = R_1 \\cdot \\frac{U_2}{U - U_2}$' },
    working: dividerWorking(d).explore(significant(f * d.u, 12)),
  });
}

export const DIVIDER = defineGenerator({
  id: 'divider',
  family: 'B8',
  title: { en: 'Voltage and current divider', de: 'Spannungs- und Stromteiler' },
  summary: { en: 'Split a voltage or a current in the ratio of the resistors.', de: 'Spannung oder Strom im Verhältnis der Widerstände teilen.' },
  given: GIVEN,
  scenarios: SCENARIOS,
  make: makeDivider,
});
