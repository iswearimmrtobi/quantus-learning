import { loop, parallel, part } from '@sdk/circuit';
import type { Random } from '@sdk/random';
import { tendencyStation, valueStation, worked } from '@sdk/builders';
import { amperes, engine, ohms, volts } from '@sdk/values';
import type { Worksheet, WorksheetGenerator, WorkingStep } from '@sdk/model';
import { OHM, PARALLEL_CARD, QUANTITIES } from '../cards';
import { EQUIVALENT } from '../mixed/generator';
import { PLACEHOLDER } from '../common';
import { writer } from '@sdk/text';

/**
 * T4 Mit der Schaltung arbeiten: what the learner does with the circuit itself. Reduce it step by
 * step, tap the lamp that is broken, move a slider, say what a change does, and try it out on a
 * copy. Three lamps in parallel on 12 V, whose currents come out round.
 */

export const SOURCE = 'U';
const LAMPS = ['R1', 'R2', 'R3'];
/** Lamp resistances whose currents at 12 V are round: 1.2 A down to 0.2 A. */
const RESISTANCES = [10, 12, 15, 20, 24, 30, 40, 60];
const U = 12;

export function makeWorking(random: Random): Worksheet {
  const [r1, r2, r3] = random.shuffle(RESISTANCES).slice(0, 3);
  const r = { R1: r1, R2: r2, R3: r3 } as Record<string, number>;
  const broken = random.pick(LAMPS);
  const left = Number(LAMPS.filter((id) => id !== broken).reduce((sum, id) => sum + U / r[id], 0).toPrecision(6));
  const set = random.pick(RESISTANCES.filter((x) => x !== r3));
  // The supply's current with one lamp changed to `value`, written as the changed lamp, primed.
  const total = (changed: string, value: number): WorkingStep => {
    const lamps = LAMPS.map((id) => (id === changed ? `${id}n` : id));
    const values = Object.fromEntries(lamps.map((key, k) => [key, ohms(key === `${changed}n` ? value : [r1, r2, r3][k])]));
    const names = { U: 'U', I: 'I', R1: 'R_1', R2: 'R_2', R3: 'R_3', [`${changed}n`]: `R_${changed.slice(1)}'` };
    return worked('I', lamps.map((key) => `\\frac{\\sym{U}}{\\sym{${key}}}`).join(' + '), { U: volts(U), ...values }, { names });
  };
  const say = writer({ u: volts(U), r1: ohms(r1), r2: ohms(r2), r3: ohms(r3), left: amperes(left), set: ohms(set), double: ohms(2 * r2) });
  const circuit = loop(
    part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(U)) }, { id: 'supply' }),
    parallel(LAMPS.map((id) => part({ id, kind: 'resistor', r: engine(ohms(r[id])) })), { id: 'lamps' }),
  );
  const [supply, lamps] = ['supply', 'lamps'].map((id) => circuit.frames.find((f) => f.id === id)!);
  const index = broken.slice(1);
  return {
    id: 'intro-working',
    family: 'T4',
    title: { en: 'Working with the circuit', de: 'Mit der Schaltung arbeiten' },
    intro: {
      en: 'Merge parts, tap a part, move a slider, try a change.',
      de: 'Hier fasst du Bauteile zusammen, tippst eines an, bewegst einen Regler und probierst etwas aus.',
    },
    learn: [
      { en: 'How to reduce a network step by step', de: 'Wie du ein Netzwerk Schritt für Schritt zusammenfasst' },
      { en: 'How to answer by tapping a part in the figure', de: 'Wie du antwortest, indem du ein Bauteil im Schaltbild antippst' },
      { en: 'How to move a slider and say what a change does', de: 'Wie du einen Regler bewegst und sagst, was eine Änderung bewirkt' },
      { en: 'How to try a change out on a copy of the circuit', de: 'Wie du eine Änderung an einer Kopie der Schaltung ausprobierst' },
    ],
    scenario: say(
      (v) => `Three lamps hang in parallel on a supply of $${v.u}$: $R_1 = ${v.r1}$, $R_2 = ${v.r2}$ and $R_3 = ${v.r3}$.`,
      (v) => `Drei Lampen hängen parallel an einer Versorgung mit $${v.u}$: $R_1 = ${v.r1}$, $R_2 = ${v.r2}$ und $R_3 = ${v.r3}$.`,
    ),
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      frames: [
        { ...supply, label: { en: 'Supply', de: 'Versorgung' } },
        { ...lamps, label: { en: 'Lamps', de: 'Lampen' } },
      ],
      frameCards: { supply: 'quantities', lamps: 'parallel' },
      caption: { en: 'The stations say what to do on the figure.', de: 'Die Stationen sagen, was im Schaltbild zu tun ist.' },
    },
    parts: [
      {
        title: { en: 'a) Reduce', de: 'a) Zusammenfassen' },
        stations: [
          {
            id: 'reduce',
            kind: 'A16',
            title: { en: 'Reduce step by step', de: 'Schrittweise zusammenfassen' },
            question: {
              en: 'Choose two resistances below that are in parallel, then “In parallel”: the result takes their place. Go on until one is left, then “Check”. A step that does not hold is shown; “Undo” takes the last one back.',
              de: 'Wähle unten zwei Widerstände, die parallel liegen, dann klicke „Parallel“: Das Ergebnis tritt an ihre Stelle. Mach weiter, bis einer übrig ist, dann klicke „Prüfen“. Ein Schritt, der nicht stimmt, wird angezeigt; „Zurück“ nimmt den letzten zurück.',
            },
            check: { type: 'reduce', source: SOURCE },
            cards: ['equivalent'],
            hints: [
              { text: { en: 'Which two resistors hang between the same two wires?', de: 'Welche zwei Widerstände hängen zwischen denselben zwei Leitungen?' } },
              { text: { en: 'All three do: start with any two of them.', de: 'Alle drei: Fang mit zweien davon an.' }, card: 'parallel' },
              { text: { en: 'Two merges: first two lamps, then the result with the third.', de: 'Zwei Schritte: erst zwei Lampen, dann das Ergebnis mit der dritten.' }, card: 'equivalent' },
            ],
            solution: { en: 'Reduced, the network is:', de: 'Zusammengefasst ist das Netzwerk:' },
          },
        ],
      },
      {
        title: { en: 'b) Find the fault', de: 'b) Den Fehler finden' },
        stations: [
          {
            id: 'fault',
            kind: 'A17',
            title: { en: 'Which lamp is broken?', de: 'Welche Lampe ist kaputt?' },
            question: say(
              (v) => `One lamp has failed: the supply now gives only $${v.left}$. Tap the broken lamp in the figure, then press “Check”.`,
              (v) => `Eine Lampe ist ausgefallen: Die Versorgung liefert nur noch $${v.left}$. Tippe die kaputte Lampe im Schaltbild an, dann „Prüfen“.`,
            ),
            check: { type: 'fault', readings: [{ part: SOURCE, quantity: 'current', value: engine(amperes(left)) }], part: broken },
            cards: ['parallel'],
            onFigure: true,
            after: ['reduce'],
            caption: { en: 'Tap the lamp you think is broken.', de: 'Tippe die Lampe an, die du für kaputt hältst.' },
            hints: [
              { text: { en: 'What current does each lamp draw on its own?', de: 'Welchen Strom nimmt jede Lampe für sich auf?' } },
              { text: { en: 'In parallel each lamp has the full voltage: $I = \\frac{U}{R}$ each; they add up.', de: 'Parallel liegt an jeder Lampe die volle Spannung: je $I = \\frac{U}{R}$; die Ströme addieren sich.' }, card: 'parallel' },
              { text: { en: 'Which two lamps together give the current measured?', de: 'Welche zwei Lampen ergeben zusammen den gemessenen Strom?' } },
            ],
            solution: { en: `Lamp $R_${index}$: the other two together draw the current measured.`, de: `Die Lampe $R_${index}$: Die anderen beiden nehmen zusammen den gemessenen Strom auf.` },
          },
        ],
      },
      {
        title: { en: 'c) A slider and a change', de: 'c) Ein Regler und eine Änderung' },
        stations: [
          {
            id: 'slider',
            kind: 'A19',
            title: { en: 'Turn $R_3$', de: '$R_3$ verstellen' },
            question: say(
              (v) => `Move the slider: the figure and the plot follow it. Set $R_3 = ${v.set}$: what current does the supply give then?`,
              (v) => `Bewege den Schieberegler: Schaltbild und Diagramm folgen ihm. Stell $R_3 = ${v.set}$ ein: Welchen Strom liefert die Versorgung dann?`,
            ),
            check: { type: 'value', part: SOURCE, quantity: 'current', changes: [{ part: 'R3', set: { r: engine(ohms(set)) } }] },
            slider: { part: 'R3', field: 'r', symbol: 'R_3', unit: '\\Omega', min: 5, max: 100, step: 1, start: r3 },
            plot: {
              latex: `\\frac{${U}}{${r1}} + \\frac{${U}}{${r2}} + \\frac{${U}}{x}`,
              x: { symbol: 'R_3', unit: '\\Omega', min: 5, max: 100 },
              y: { symbol: 'I', unit: 'A', min: 0, max: Math.ceil(U / r1 + U / r2 + U / 5) },
            },
            placeholder: PLACEHOLDER.current,
            after: ['reduce'],
            cards: ['parallel'],
            hints: [
              { text: { en: 'Read the plot above the slider at that $R_3$.', de: 'Lies das Diagramm über dem Regler bei diesem $R_3$ ab.' } },
              { text: { en: 'Or work it out: the three lamp currents add up.', de: 'Oder rechne: Die drei Lampenströme addieren sich.' }, card: 'parallel' },
              { text: { en: '$I = \\frac{U}{R_1} + \\frac{U}{R_2} + \\frac{U}{R_3}$', de: '$I = \\frac{U}{R_1} + \\frac{U}{R_2} + \\frac{U}{R_3}$' } },
            ],
            solution: { en: '$I = \\frac{U}{R_1} + \\frac{U}{R_2} + \\frac{U}{R_3}$ with the new $R_3$.', de: '$I = \\frac{U}{R_1} + \\frac{U}{R_2} + \\frac{U}{R_3}$ mit dem neuen $R_3$.' },
            working: [total('R3', set)],
          },
          tendencyStation(random, {
            title: { en: 'If $R_1$ fails', de: 'Wenn $R_1$ ausfällt' },
            question: {
              en: 'Lamp $R_1$ fails. For each quantity, choose whether it rises (↑), falls (↓) or stays (=).',
              de: 'Die Lampe $R_1$ fällt aus. Wähle für jede Größe, ob sie steigt (↑), sinkt (↓) oder bleibt (=).',
            },
            changes: [{ part: 'R1', remove: true }],
            quantities: [
                { id: 'I', symbol: 'I', part: SOURCE, quantity: 'current' as const },
                { id: 'U2', symbol: 'U_2', part: 'R2', quantity: 'voltage' as const },
                { id: 'I2', symbol: 'I_2', part: 'R2', quantity: 'current' as const },
              ],
            after: ['reduce'],
            cards: ['parallel'],
            hints: [
              { en: 'What voltage does $R_2$ have, with or without $R_1$?', de: 'Welche Spannung hat $R_2$, mit oder ohne $R_1$?' },
              { text: { en: 'The full supply voltage either way: so its current stays too.', de: 'So oder so die volle Versorgungsspannung: Also bleibt auch sein Strom.' }, card: 'parallel' },
              { en: 'The supply’s current is the sum: one lamp less, less current.', de: 'Der Strom der Versorgung ist die Summe: eine Lampe weniger, weniger Strom.' },
            ],
            solution: { en: '$U_2$ and $I_2$ stay; the total current $I$ falls by the current of $R_1$.', de: '$U_2$ und $I_2$ bleiben; der Gesamtstrom $I$ sinkt um den Strom von $R_1$.' },
          }),
        ],
      },
    ],
    further: [
      valueStation({
        id: 'try',
        kind: 'A22',
        title: { en: 'Try it out', de: 'Ausprobieren' },
        question: say(
          (v) => `Now the switch “Try it out” above the figure works: double-click $R_2$ and give it $${v.double}$, and the values at the parts follow. What current does the supply give then? “Reset” brings the task’s circuit back.`,
          (v) => `Jetzt geht der Schalter „Ausprobieren“ über dem Bild: Doppelklick auf $R_2$, gib ihm $${v.double}$, und die Werte an den Bauteilen folgen. Welchen Strom liefert die Versorgung dann? „Zurücksetzen“ holt die Schaltung der Aufgabe zurück.`,
        ),
        check: { part: SOURCE, quantity: 'current', changes: [{ part: 'R2', set: { r: engine(ohms(2 * r2)) } }] },
        after: ['tendency'],
        clips: ['try'],
        cards: ['parallel'],
        hints: [
          { en: 'Read it off at the supply, once $R_2$ is changed on the copy.', de: 'Lies ihn an der Versorgung ab, sobald $R_2$ auf der Kopie geändert ist.' },
          { text: { en: 'Twice the resistance: half the current through $R_2$.', de: 'Doppelter Widerstand: halber Strom durch $R_2$.' }, card: 'ohm' },
          { en: '$I = \\frac{U}{R_1} + \\frac{U}{2 R_2} + \\frac{U}{R_3}$', de: '$I = \\frac{U}{R_1} + \\frac{U}{2 R_2} + \\frac{U}{R_3}$' },
        ],
        working: [total('R2', 2 * r2)],
      }),
    ],
    cards: [QUANTITIES, OHM, PARALLEL_CARD, EQUIVALENT],
    level: 2,
    spotlights: {
      reduce: [
        { place: 'chips', text: { en: 'Choose two that are in parallel, then “In parallel”.', de: 'Wähle zwei, die parallel liegen, dann klicke „Parallel“.' } },
      ],
      fault: [
        { place: 'figure', text: { en: 'Tap the lamp you think is broken.', de: 'Tippe die Lampe an, die du für kaputt hältst.' } },
      ],
      slider: [
        { place: 'slider', text: { en: 'Drag the slider.', de: 'Zieh den Regler.' } },
        { place: 'figure', text: { en: 'The values at the parts follow it.', de: 'Die Werte an den Bauteilen folgen ihm.' } },
      ],
      tendency: [
        { place: 'input', text: { en: '↑, ↓ or = for each quantity.', de: 'Wähle ↑, ↓ oder = für jede Größe.' } },
      ],
      try: [
        { place: 'try', text: { en: 'Switch it on, then double-click R2 to change it.', de: 'Schalte es ein, dann Doppelklick auf R2, um ihn zu ändern.' } },
      ],
    },
  };
}

export const WORKING: WorksheetGenerator = {
  id: 'intro-working',
  family: 'T4',
  title: { en: 'Working with the circuit', de: 'Mit der Schaltung arbeiten' },
  summary: { en: 'Reduce a circuit, find a fault, move a slider and see what changes.', de: 'Schaltung zusammenfassen, Fehler finden, mit dem Schieberegler ausprobieren.' },
  given: [{ id: 'any', label: { en: 'Three lamps in parallel', de: 'Drei Lampen parallel' } }],
  make: makeWorking,
};
