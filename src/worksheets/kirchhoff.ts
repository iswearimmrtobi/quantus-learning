import { fromFile, type EditorElement } from '@quantus/circuit/model';
import basicKirchhoff from '@quantus-root/example_circuits/basic_kirchhoff.json';
import type { Worksheet } from '../worksheet/model';

/** A source and two resistors in one loop, for the card on the loop rule. */
const LOOP: EditorElement[] = [
  { id: 'V1', kind: 'voltageSource', u: '12V', x: 100, y: 200, rotation: 0 },
  { id: 'R1', kind: 'resistor', r: '100\\Omega', x: 100, y: 80, rotation: 0 },
  { id: 'R2', kind: 'resistor', r: '200\\Omega', x: 220, y: 80, rotation: 0 },
  { id: 'W1', kind: 'wire', x: 60, y: 80, x2: 60, y2: 200, rotation: 0 },
  { id: 'W2', kind: 'wire', x: 140, y: 80, x2: 180, y2: 80, rotation: 0 },
  { id: 'W3', kind: 'wire', x: 260, y: 80, x2: 260, y2: 200, rotation: 0 },
  { id: 'W4', kind: 'wire', x: 140, y: 200, x2: 260, y2: 200, rotation: 0 },
];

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

/** The example circuit without its source: the learner chooses what goes there (A1). */
const WIRED = fromFile(basicKirchhoff).filter((e) => e.id !== 'V1');
/** Where the source stands, between the wires at x = 640 and 720. */
const AT = { x: 680, y: 320, rotation: 0 };

/**
 * Kirchhoff's rules on a source of 100 V and three resistors of 1 kΩ: R1 in series with R2 and R3
 * in parallel. The first lesson, until the family B10 is generated (M6).
 */
export const KIRCHHOFF: Worksheet = {
  id: 'kirchhoff-rules',
  family: 'B10',
  title: { en: "Kirchhoff's rules", de: 'Kirchhoffsche Regeln' },
  intro: {
    en: 'Work it out yourself and check every step here. Help comes in stages: a thought prompt, then a hint, then the approach.',
    de: 'Löse die Aufgabe selbst und prüfe jeden Schritt hier. Hilfe gibt es in Stufen: erst ein Denkanstoß, dann ein Hinweis, dann der Ansatz.',
  },
  scenario: {
    en: 'A source of $100\\,\\mathrm{V}$ feeds three resistors of $1\\,\\mathrm{k\\Omega}$ each: $R_1$ in series, $R_2$ and $R_3$ in parallel behind it.',
    de: 'Eine Quelle mit $100\\,\\mathrm{V}$ speist drei Widerstände von je $1\\,\\mathrm{k\\Omega}$: $R_1$ in Reihe, dahinter $R_2$ und $R_3$ parallel.',
  },
  tasks: [
    { en: 'Calculate the currents through $R_1$ and $R_2$.', de: 'Berechnen Sie die Ströme durch $R_1$ und $R_2$.' },
    { en: 'Calculate the voltages across $R_1$ and $R_2$.', de: 'Berechnen Sie die Spannungen an $R_1$ und $R_2$.' },
  ],
  given: [{ id: 'source-resistors', label: { en: 'Source voltage and resistors', de: 'Quellenspannung und Widerstände' } }],
  circuit: WIRED,
  // A placeholder until station 1 puts a model in it.
  frames: [{ id: 'source', label: { en: 'Source', de: 'Quelle' }, members: [], terminals: [], closed: true, box: { x: 640, y: 300, w: 80, h: 40 } }],
  frameCards: { source: 'source' },
  caption: {
    en: 'Tap the label of a frame to see what it stands for.',
    de: 'Tippe auf die Beschriftung eines Rahmens, um zu sehen, wofür er steht.',
  },
  parts: [
    {
      title: { en: 'a) Currents', de: 'a) Ströme' },
      stations: [
        {
          id: 'given',
          kind: 'A5',
          title: { en: 'What is given?', de: 'Was ist gegeben?' },
          question: { en: 'Which quantity of the figure does each value from the text stand for?', de: 'Für welche Größe im Schaltbild steht jeder Wert aus dem Text?' },
          check: {
            type: 'assign',
            symbols: [
              { id: 'Uq', symbol: 'U_q' },
              { id: 'I1', symbol: 'I_1' },
              { id: 'U1', symbol: 'U_1' },
              { id: 'R', symbol: 'R_1 = R_2 = R_3' },
            ],
            items: [
              { value: '100\\,\\mathrm{V}', note: { en: 'of the source', de: 'der Quelle' }, answers: ['Uq'] },
              { value: '1\\,\\mathrm{k\\Omega}', note: { en: 'each', de: 'je' }, answers: ['R'] },
            ],
          },
          hints: [
            { text: { en: 'Look at the unit of each value: what kind of quantity is it?', de: 'Sieh dir die Einheit jedes Werts an: Welche Art Größe ist es?' } },
            { text: { en: 'Volts are a voltage, ohms a resistance.', de: 'Volt ist eine Spannung, Ohm ein Widerstand.' } },
            {
              text: {
                en: 'The $100\\,\\mathrm{V}$ belong to the source, not to $R_1$; the voltage across $R_1$ you work out later.',
                de: 'Die $100\\,\\mathrm{V}$ gehören zur Quelle, nicht zu $R_1$; die Spannung an $R_1$ rechnest du später aus.',
              },
            },
          ],
          solution: { en: 'The source voltage and the three equal resistors are given:', de: 'Gegeben sind die Quellenspannung und die drei gleichen Widerstände:' },
        },
        {
          id: 'model',
          kind: 'A1',
          title: { en: 'What feeds the circuit?', de: 'Was speist die Schaltung?' },
          question: {
            en: 'The frame “Source” is still empty. Which model fits the task text?',
            de: 'Der Rahmen „Quelle“ ist noch leer. Welches Modell passt zum Aufgabentext?',
          },
          check: {
            type: 'model',
            frame: 'source',
            options: [
              {
                id: 'voltage',
                label: { en: 'Ideal voltage source, $100\\,\\mathrm{V}$', de: 'Ideale Spannungsquelle, $100\\,\\mathrm{V}$' },
                elements: [{ id: 'V1', kind: 'voltageSource', u: '100V', ...AT }],
                right: true,
              },
              {
                id: 'current',
                label: { en: 'Ideal current source, $100\\,\\mathrm{mA}$', de: 'Ideale Stromquelle, $100\\,\\mathrm{mA}$' },
                elements: [{ id: 'I1', kind: 'currentSource', i: '100mA', ...AT }],
                why: {
                  en: 'A current source holds its current, whatever the voltage. The text gives the source a voltage.',
                  de: 'Eine Stromquelle hält ihren Strom, egal bei welcher Spannung. Der Text gibt der Quelle eine Spannung.',
                },
              },
              {
                id: 'resistor',
                label: { en: 'A resistor of $100\\,\\Omega$', de: 'Ein Widerstand von $100\\,\\Omega$' },
                elements: [{ id: 'R4', kind: 'resistor', r: '100\\Omega', ...AT }],
                why: {
                  en: 'A resistor only turns energy into heat; something has to drive the current.',
                  de: 'Ein Widerstand setzt Energie nur in Wärme um; irgendetwas muss den Strom antreiben.',
                },
              },
            ],
          },
          caption: {
            en: 'Choose in station 2 what goes into the frame “?”.',
            de: 'Wähle in Station 2, was in den Rahmen „?“ gehört.',
          },
          cards: ['source'],
          hints: [
            { text: { en: 'What does the text say about the source?', de: 'Was sagt der Text über die Quelle?' } },
            { text: { en: 'It gives the source a voltage, not a current.', de: 'Er gibt der Quelle eine Spannung, keinen Strom.' }, card: 'source' },
            {
              text: { en: 'A source that keeps its voltage whatever current flows is an ideal voltage source.', de: 'Eine Quelle, die ihre Spannung bei jedem Strom hält, ist eine ideale Spannungsquelle.' },
            },
          ],
          solution: { en: 'An ideal voltage source of $100\\,\\mathrm{V}$.', de: 'Eine ideale Spannungsquelle mit $100\\,\\mathrm{V}$.' },
        },
        {
          id: 'current-r1',
          kind: 'A10',
          title: { en: 'Current through $R_1$', de: 'Strom durch $R_1$' },
          question: { en: 'Which current flows through $R_1$?', de: 'Welcher Strom fließt durch $R_1$?' },
          check: { type: 'value', part: 'R1', quantity: 'current' },
          placeholder: '12mA',
          onFigure: true,
          after: ['model'],
          cards: ['series-parallel'],
          caption: {
            en: 'Find in the figure which resistors lie in series and which in parallel.',
            de: 'Suche im Schaltbild, welche Widerstände in Reihe und welche parallel liegen.',
          },
          hints: [
            {
              text: { en: 'All of the current from the source has to pass $R_1$. What resists it on its way?', de: 'Der ganze Strom der Quelle muss durch $R_1$. Was stellt sich ihm auf seinem Weg entgegen?' },
            },
            {
              text: {
                en: '$R_2$ and $R_3$ in parallel act like one resistor; the source sees it in series with $R_1$.',
                de: '$R_2$ und $R_3$ parallel wirken wie ein einziger Widerstand; die Quelle sieht ihn in Reihe mit $R_1$.',
              },
              card: 'series-parallel',
            },
            {
              text: {
                en: '$R_{23} = \\frac{R_2 R_3}{R_2 + R_3}$, then $I_1 = \\frac{U_q}{R_1 + R_{23}}$.',
                de: '$R_{23} = \\frac{R_2 R_3}{R_2 + R_3}$, dann $I_1 = \\frac{U_q}{R_1 + R_{23}}$.',
              },
              card: 'ohm',
            },
          ],
          solution: {
            en: '$R_{23} = 500\\,\\Omega$, so the source sees $1.5\\,\\mathrm{k\\Omega}$: $I_1 = \\frac{100\\,\\mathrm{V}}{1.5\\,\\mathrm{k\\Omega}}$.',
            de: '$R_{23} = 500\\,\\Omega$, die Quelle sieht also $1{,}5\\,\\mathrm{k\\Omega}$: $I_1 = \\frac{100\\,\\mathrm{V}}{1{,}5\\,\\mathrm{k\\Omega}}$.',
          },
        },
        {
          id: 'current-r2',
          kind: 'A10',
          title: { en: 'Current through $R_2$', de: 'Strom durch $R_2$' },
          question: { en: 'Which current flows through $R_2$?', de: 'Welcher Strom fließt durch $R_2$?' },
          check: { type: 'value', part: 'R2', quantity: 'current' },
          placeholder: '12mA',
          onFigure: true,
          after: ['current-r1'],
          cards: ['junction'],
          caption: {
            en: 'Find the junction where the current of $R_1$ splits.',
            de: 'Suche den Knoten, an dem sich der Strom von $R_1$ aufteilt.',
          },
          hints: [
            { text: { en: 'Where does the current of $R_1$ go next?', de: 'Wohin fließt der Strom von $R_1$ weiter?' } },
            {
              text: {
                en: 'At the junction it splits between $R_2$ and $R_3$; what flows in flows out.',
                de: 'Am Knoten teilt er sich auf $R_2$ und $R_3$ auf; was hineinfließt, fließt hinaus.',
              },
              card: 'junction',
            },
            {
              text: {
                en: '$I_1 = I_2 + I_3$, and $R_2 = R_3$: both take the same share.',
                de: '$I_1 = I_2 + I_3$, und $R_2 = R_3$: Beide nehmen den gleichen Anteil.',
              },
            },
          ],
          solution: { en: '$I_2 = \\frac{I_1}{2}$, as $R_2 = R_3$.', de: '$I_2 = \\frac{I_1}{2}$, da $R_2 = R_3$.' },
        },
        {
          id: 'why-equal',
          kind: 'A6',
          title: { en: 'Why the same current?', de: 'Warum derselbe Strom?' },
          question: { en: 'Why do $R_2$ and $R_3$ carry the same current?', de: 'Warum fließt durch $R_2$ und $R_3$ derselbe Strom?' },
          check: {
            type: 'choice',
            options: [
              {
                id: 'same-voltage',
                text: { en: 'They lie across the same voltage and have the same resistance.', de: 'An ihnen liegt dieselbe Spannung, und sie haben denselben Widerstand.' },
                right: true,
              },
              {
                id: 'always-halves',
                text: { en: 'At a junction the current always splits in half.', de: 'An einem Knoten teilt sich der Strom immer zur Hälfte.' },
                why: {
                  en: 'Only between equal resistances. A smaller resistance takes the larger share.',
                  de: 'Nur zwischen gleichen Widerständen. Ein kleinerer Widerstand nimmt den größeren Anteil.',
                },
              },
              {
                id: 'series',
                text: { en: 'They are in series.', de: 'Sie liegen in Reihe.' },
                why: {
                  en: 'They lie side by side between the same two junctions: that is parallel, not series.',
                  de: 'Sie liegen nebeneinander zwischen denselben zwei Knoten: Das ist parallel, nicht in Reihe.',
                },
              },
            ],
          },
          after: ['current-r2'],
          cards: ['series-parallel'],
          hints: [
            { text: { en: 'What do two parts in parallel share?', de: 'Was haben zwei parallele Bauteile gemeinsam?' } },
            { text: { en: 'In parallel each part has the same voltage.', de: 'Parallel liegt an jedem Bauteil dieselbe Spannung.' }, card: 'series-parallel' },
            { text: { en: '$I = \\frac{U}{R}$: the same $U$ and the same $R$ give the same $I$.', de: '$I = \\frac{U}{R}$: Gleiches $U$ und gleiches $R$ ergeben gleiches $I$.' }, card: 'ohm' },
          ],
          solution: {
            en: 'In parallel they lie across the same voltage; with equal resistances, $I = \\frac{U}{R}$ is the same for both.',
            de: 'Parallel liegt an beiden dieselbe Spannung; bei gleichen Widerständen ist $I = \\frac{U}{R}$ für beide gleich.',
          },
        },
        {
          id: 'current-amperes',
          kind: 'A14',
          title: { en: '$I_1$ in amperes', de: '$I_1$ in Ampere' },
          question: { en: 'Write the current through $R_1$ in amperes, without a prefix.', de: 'Schreibe den Strom durch $R_1$ in Ampere, ohne Vorsatz.' },
          check: { type: 'value', part: 'R1', quantity: 'current', unit: 'A' },
          placeholder: '0.012A',
          after: ['current-r1'],
          hints: [
            { text: { en: 'What does the “m” in mA stand for?', de: 'Wofür steht das „m“ in mA?' } },
            { text: { en: 'Milli is a thousandth.', de: 'Milli ist ein Tausendstel.' } },
            { text: { en: '$1\\,\\mathrm{mA} = 0.001\\,\\mathrm{A}$: move the decimal point three places to the left.', de: '$1\\,\\mathrm{mA} = 0{,}001\\,\\mathrm{A}$: Schiebe das Komma um drei Stellen nach links.' } },
          ],
          solution: { en: 'Divide the value in mA by 1000.', de: 'Teile den Wert in mA durch 1000.' },
        },
        {
          id: 'own',
          kind: 'A11',
          title: { en: 'Your own intermediate result', de: 'Eigenes Zwischenergebnis' },
          question: {
            en: 'Went another way? Choose any part and quantity and check the value you got for it.',
            de: 'Einen anderen Weg gegangen? Wähle ein Bauteil und eine Größe und prüfe den Wert, den du dafür hast.',
          },
          check: { type: 'own' },
          placeholder: '12V',
          after: ['model'],
          hints: [
            { text: { en: 'Which value did you work out first on your way?', de: 'Welchen Wert hast du auf deinem Weg zuerst ausgerechnet?' } },
            {
              text: { en: 'Every part has a current, a voltage and a power; a resistor also its resistance.', de: 'Jedes Bauteil hat einen Strom, eine Spannung und eine Leistung; ein Widerstand auch seinen Widerstand.' },
            },
            { text: { en: "Ohm's law links the three at each resistor.", de: 'An jedem Widerstand verbindet das ohmsche Gesetz die drei.' }, card: 'ohm' },
          ],
          solution: { en: 'The value of the quantity you chose:', de: 'Der Wert der gewählten Größe:' },
        },
      ],
    },
    {
      title: { en: 'b) Voltages', de: 'b) Spannungen' },
      stations: [
        {
          id: 'voltage-r2',
          kind: 'A10',
          title: { en: 'Voltage across $R_2$', de: 'Spannung an $R_2$' },
          question: { en: 'Which voltage lies across $R_2$?', de: 'Welche Spannung liegt an $R_2$?' },
          check: { type: 'value', part: 'R2', quantity: 'voltage' },
          placeholder: '12V',
          after: ['current-r2'],
          cards: ['ohm'],
          hints: [
            { text: { en: 'You know the current through $R_2$ and its resistance.', de: 'Du kennst den Strom durch $R_2$ und seinen Widerstand.' } },
            { text: { en: "Ohm's law links the three.", de: 'Das ohmsche Gesetz verbindet die drei.' }, card: 'ohm' },
            { text: { en: '$U_2 = R_2 \\cdot I_2$', de: '$U_2 = R_2 \\cdot I_2$' } },
          ],
          solution: {
            en: '$U_2 = 1\\,\\mathrm{k\\Omega} \\cdot I_2$, the same as across $R_3$.',
            de: '$U_2 = 1\\,\\mathrm{k\\Omega} \\cdot I_2$, genauso viel wie an $R_3$.',
          },
        },
        {
          id: 'voltage-r1',
          kind: 'A10',
          title: { en: 'Voltage across $R_1$', de: 'Spannung an $R_1$' },
          question: { en: 'Which voltage lies across $R_1$?', de: 'Welche Spannung liegt an $R_1$?' },
          check: { type: 'value', part: 'R1', quantity: 'voltage' },
          placeholder: '12V',
          onFigure: true,
          after: ['voltage-r2'],
          cards: ['loop'],
          caption: {
            en: 'Follow a loop through the source, $R_1$ and $R_2$.',
            de: 'Folge einer Masche durch die Quelle, $R_1$ und $R_2$.',
          },
          hints: [
            { text: { en: 'Go once around the loop through the source, $R_1$ and $R_2$.', de: 'Geh einmal um die Masche durch die Quelle, $R_1$ und $R_2$.' } },
            { text: { en: 'Around a loop the voltages add up to zero.', de: 'In einer Masche ist die Summe der Spannungen null.' }, card: 'loop' },
            { text: { en: '$U_q = U_1 + U_2$, so $U_1 = U_q - U_2$.', de: '$U_q = U_1 + U_2$, also $U_1 = U_q - U_2$.' } },
          ],
          solution: { en: '$U_1 = 100\\,\\mathrm{V} - U_2$', de: '$U_1 = 100\\,\\mathrm{V} - U_2$' },
        },
        {
          id: 'r3-doubled',
          kind: 'A7',
          title: { en: 'If $R_3$ were larger', de: 'Wenn $R_3$ größer wäre' },
          question: {
            en: '$R_3$ is replaced by $2\\,\\mathrm{k\\Omega}$. Does each quantity rise, fall or stay?',
            de: '$R_3$ wird durch $2\\,\\mathrm{k\\Omega}$ ersetzt. Steigt, sinkt oder bleibt jede Größe?',
          },
          check: {
            type: 'tendency',
            changes: [{ part: 'R3', set: { r: '2k\\Omega' } }],
            quantities: [
              { id: 'I1', symbol: 'I_1', part: 'R1', quantity: 'current' },
              { id: 'U1', symbol: 'U_1', part: 'R1', quantity: 'voltage' },
              { id: 'U2', symbol: 'U_2', part: 'R2', quantity: 'voltage' },
              { id: 'I2', symbol: 'I_2', part: 'R2', quantity: 'current' },
            ],
          },
          after: ['voltage-r1'],
          cards: ['series-parallel'],
          caption: { en: 'Think through what the larger $R_3$ changes, from the source on.', de: 'Überlege, was das größere $R_3$ ändert, von der Quelle aus.' },
          hints: [
            { text: { en: 'What happens to the resistance the source sees?', de: 'Was passiert mit dem Widerstand, den die Quelle sieht?' } },
            {
              text: {
                en: 'The parallel pair gets larger, so the whole gets larger: less current through $R_1$.',
                de: 'Das parallele Paar wird größer, also das Ganze auch: weniger Strom durch $R_1$.',
              },
              card: 'series-parallel',
            },
            {
              text: {
                en: 'Less current means less voltage across $R_1$; the rest of the $100\\,\\mathrm{V}$ lies across $R_2$.',
                de: 'Weniger Strom heißt weniger Spannung an $R_1$; der Rest der $100\\,\\mathrm{V}$ liegt an $R_2$.',
              },
              card: 'loop',
            },
          ],
          solution: {
            en: '$I_1$ and $U_1$ fall; $U_2 = 100\\,\\mathrm{V} - U_1$ rises, and with it $I_2 = \\frac{U_2}{R_2}$.',
            de: '$I_1$ und $U_1$ sinken; $U_2 = 100\\,\\mathrm{V} - U_1$ steigt, und mit ihr $I_2 = \\frac{U_2}{R_2}$.',
          },
        },
      ],
    },
  ],
  further: [
    {
      id: 'without-r3',
      kind: 'A22',
      title: { en: 'Without $R_3$', de: 'Ohne $R_3$' },
      question: {
        en: '$R_3$ burns through and no longer conducts. Which current flows through $R_1$ now?',
        de: '$R_3$ brennt durch und leitet nicht mehr. Welcher Strom fließt jetzt durch $R_1$?',
      },
      check: { type: 'value', part: 'R1', quantity: 'current', changes: [{ part: 'R3', remove: true }] },
      placeholder: '12mA',
      after: ['current-r1'],
      cards: ['series-parallel'],
      hints: [
        { text: { en: 'Which paths are left for the current?', de: 'Welche Wege bleiben dem Strom?' } },
        { text: { en: 'Only $R_1$ and $R_2$ remain, in series.', de: 'Nur $R_1$ und $R_2$ bleiben, in Reihe.' }, card: 'series-parallel' },
        { text: { en: '$I_1 = \\frac{U_q}{R_1 + R_2}$', de: '$I_1 = \\frac{U_q}{R_1 + R_2}$' } },
      ],
      solution: {
        en: '$I_1 = \\frac{100\\,\\mathrm{V}}{2\\,\\mathrm{k\\Omega}}$: less than before, as the source now sees more resistance.',
        de: '$I_1 = \\frac{100\\,\\mathrm{V}}{2\\,\\mathrm{k\\Omega}}$: weniger als vorher, da die Quelle jetzt mehr Widerstand sieht.',
      },
    },
    {
      id: 'power-source',
      kind: 'A10',
      title: { en: 'What the source delivers', de: 'Was die Quelle abgibt' },
      question: { en: 'Which power does the source deliver?', de: 'Welche Leistung gibt die Quelle ab?' },
      check: { type: 'value', part: 'V1', quantity: 'power' },
      placeholder: '1W',
      after: ['current-r1'],
      cards: ['power'],
      hints: [
        { text: { en: 'Power is voltage times current. Which current leaves the source?', de: 'Leistung ist Spannung mal Strom. Welcher Strom verlässt die Quelle?' } },
        { text: { en: 'It is the current through $R_1$.', de: 'Es ist der Strom durch $R_1$.' }, card: 'power' },
        { text: { en: '$P_q = U_q \\cdot I_1$', de: '$P_q = U_q \\cdot I_1$' } },
      ],
      solution: {
        en: '$P_q = 100\\,\\mathrm{V} \\cdot I_1$; the resistors turn all of it into heat.',
        de: '$P_q = 100\\,\\mathrm{V} \\cdot I_1$; die Widerstände setzen alles in Wärme um.',
      },
    },
    {
      id: 'energy-hour',
      kind: 'A14',
      title: { en: 'An hour long', de: 'Eine Stunde lang' },
      question: {
        en: 'The circuit runs for an hour. Roughly how much energy does the source give off, in watt-hours?',
        de: 'Die Schaltung läuft eine Stunde. Ungefähr wie viel Energie gibt die Quelle ab, in Wattstunden?',
      },
      check: { type: 'value', expected: '\\frac{20}{3}\\,\\mathrm{Wh}', factor: 2, unit: 'Wh' },
      placeholder: '1Wh',
      after: ['power-source'],
      cards: ['power'],
      hints: [
        { text: { en: 'Energy is power times time.', de: 'Energie ist Leistung mal Zeit.' }, card: 'power' },
        { text: { en: 'You know the power of the source; an hour is the time.', de: 'Die Leistung der Quelle kennst du; die Zeit ist eine Stunde.' } },
        { text: { en: '$W = P \\cdot t$; watts times hours gives watt-hours.', de: '$W = P \\cdot t$; Watt mal Stunden ergibt Wattstunden.' } },
      ],
      solution: { en: '$W = P_q \\cdot 1\\,\\mathrm{h}$', de: '$W = P_q \\cdot 1\\,\\mathrm{h}$' },
    },
  ],
  cards: [
    {
      id: 'junction',
      title: { en: 'Junction rule', de: 'Knotenregel' },
      body: [
        {
          en: 'At every junction, the currents flowing in add up to the currents flowing out: no charge is lost or piles up.',
          de: 'An jedem Knoten ist die Summe der zufließenden Ströme gleich der Summe der abfließenden: Ladung geht nicht verloren und staut sich nicht.',
        },
        { en: 'Here the current from the source splits between $R_1$ and $R_2$.', de: 'Hier teilt sich der Strom der Quelle auf $R_1$ und $R_2$ auf.' },
      ],
      formula: '\\sum I_\\text{in} = \\sum I_\\text{out}',
      figure: { elements: JUNCTION },
    },
    {
      id: 'loop',
      title: { en: 'Loop rule', de: 'Maschenregel' },
      body: [
        {
          en: 'Around every closed loop the voltages add up to zero. Going round in one direction, a voltage counts positive where its arrow points along, negative where it points against.',
          de: 'In jeder geschlossenen Masche ist die Summe der Spannungen null. Beim Umlauf in einer Richtung zählt eine Spannung positiv, wenn ihr Pfeil mitläuft, negativ, wenn er entgegen zeigt.',
        },
        { en: 'Here: $U_q = U_1 + U_2$.', de: 'Hier: $U_q = U_1 + U_2$.' },
      ],
      formula: '\\sum U = 0',
      figure: { elements: LOOP },
    },
    {
      id: 'ohm',
      title: { en: "Ohm's law", de: 'Ohmsches Gesetz' },
      body: [
        {
          en: 'The voltage across a resistor is its resistance times the current through it.',
          de: 'Die Spannung an einem Widerstand ist sein Widerstand mal der Strom durch ihn.',
        },
      ],
      formula: 'U = R \\cdot I',
    },
    {
      id: 'series-parallel',
      title: { en: 'Series and parallel', de: 'Reihe und parallel' },
      body: [
        {
          en: 'In series the same current flows through each part, and the resistances add up.',
          de: 'In Reihe fließt durch jedes Bauteil derselbe Strom, und die Widerstände addieren sich.',
        },
        {
          en: 'In parallel each part has the same voltage, and the conductances add up. For two resistors:',
          de: 'Parallel liegt an jedem Bauteil dieselbe Spannung, und die Leitwerte addieren sich. Für zwei Widerstände:',
        },
      ],
      formula: 'R_\\text{s} = R_1 + R_2 \\qquad R_\\text{p} = \\frac{R_1 R_2}{R_1 + R_2}',
    },
    {
      id: 'power',
      title: { en: 'Power', de: 'Leistung' },
      body: [
        {
          en: 'Electric power is voltage times current. A source gives off what the resistors turn into heat.',
          de: 'Elektrische Leistung ist Spannung mal Strom. Was eine Quelle abgibt, setzen die Widerstände in Wärme um.',
        },
      ],
      formula: 'P = U \\cdot I = R \\cdot I^2 = \\frac{U^2}{R}',
    },
    {
      id: 'source',
      title: { en: 'Ideal voltage source', de: 'Ideale Spannungsquelle' },
      body: [
        {
          en: 'An ideal voltage source keeps its voltage whatever current is drawn from it. A real one, a battery, also has an inner resistance; that comes with the worksheet on real sources.',
          de: 'Eine ideale Spannungsquelle hält ihre Spannung, egal welcher Strom entnommen wird. Eine reale, etwa eine Batterie, hat zusätzlich einen Innenwiderstand; der kommt mit dem Arbeitsblatt zur realen Quelle.',
        },
      ],
    },
  ],
};
