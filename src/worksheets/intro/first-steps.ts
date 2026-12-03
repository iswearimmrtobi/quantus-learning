import { loop, part } from '../../generate/circuit';
import type { Random } from '../../generate/random';
import type { Spotlight } from '../../spotlights';
import { amperes, drawUntil, engine, isNice, ohms, resistor, significant, volts, watts } from '../../generate/values';
import type { Worksheet, WorksheetGenerator } from '../../worksheet/model';
import { OHM, POWER, QUANTITIES, UNITS } from '../cards';
import { writer } from '../text';

/**
 * T1 Erste Schritte: how a worksheet works, on a torch (a battery and a bulb). A choice, a value
 * with its unit, the same value in milliamperes, the three stages of help, and Weiterdenken; the
 * texts say which button does what.
 */

export const SOURCE = 'U';
export const LAMP = 'R';

/** Once a station is right: where the work goes on. */
const NEXT: Spotlight = {
  place: 'next',
  from: 'done',
  text: { en: 'Right! Go on here: open the next station.', de: 'Richtig! Hier geht es weiter: Öffne die nächste Station.' },
};

export function makeFirstSteps(random: Random): Worksheet {
  const { u, r, i } = drawUntil(
    () => {
      const u = random.pick([3, 4.5, 6]);
      const r = resistor(random, 10, 47);
      return { u, r, i: u / r };
    },
    (v) => isNice(v.i, 3) && v.i >= 0.1 && v.i <= 0.5,
  );
  const say = writer({ u: volts(u), r: ohms(r), i: amperes(significant(i, 3)), p: watts(significant(u * i, 3)) });
  const circuit = loop(part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(u)) }, { id: 'battery' }), part({ id: LAMP, kind: 'resistor', r: engine(ohms(r)) }, { id: 'bulb' }));
  const [battery, bulb] = ['battery', 'bulb'].map((id) => circuit.frames.find((f) => f.id === id)!);
  return {
    id: 'intro-first-steps',
    family: 'T1',
    title: { en: 'First steps', de: 'Erste Schritte' },
    intro: {
      en: 'Left the task and its circuit, right the stations, one after another.',
      de: 'Links die Aufgabe und ihre Schaltung, rechts die Stationen, eine nach der anderen.',
    },
    learn: [
      { en: 'How a worksheet is laid out: the task and its circuit on the left, the stations on the right', de: 'Wie ein Arbeitsblatt aufgebaut ist: links die Aufgabe mit ihrer Schaltung, rechts die Stationen' },
      { en: 'How to choose an answer and have it checked', de: 'Wie du eine Antwort wählst und prüfen lässt' },
      { en: 'How to enter a value with its unit, also in milliamperes', de: 'Wie du einen Wert mit Einheit eingibst, auch in Milliampere' },
      { en: 'How to get help in three stages, and when you see the solution', de: 'Wie du dir in drei Stufen helfen lässt und wann du die Lösung siehst' },
      { en: 'What Weiterdenken asks after the task', de: 'Was „Weiterdenken“ nach der Aufgabe fragt' },
    ],
    scenario: say(
      (v) => `A torch runs off a battery of $${v.u}$. Its bulb has a resistance of $${v.r}$.`,
      (v) => `Eine Taschenlampe läuft mit einer Batterie von $${v.u}$. Ihre Glühlampe hat einen Widerstand von $${v.r}$.`,
    ),
    circuit: circuit.elements,
    frames: [
      { ...battery, label: { en: 'Battery', de: 'Batterie' } },
      { ...bulb, label: { en: 'Bulb', de: 'Glühlampe' } },
    ],
    frameCards: { battery: 'quantities', bulb: 'ohm' },
    caption: {
      en: 'The figure is the circuit of the task. Tap the label of a frame to see what it stands for.',
      de: 'Das Schaltbild ist die Schaltung der Aufgabe. Tippe auf die Beschriftung eines Rahmens, um zu sehen, wofür er steht.',
    },
    parts: [
      {
        title: { en: 'a) Choosing an answer', de: 'a) Eine Antwort wählen' },
        task: { en: 'Read the task card and look at the circuit.', de: 'Lies die Aufgabe und sieh dir die Schaltung an.' },
        stations: [
          {
            id: 'source',
            kind: 'A6',
            title: { en: 'Where the voltage comes from', de: 'Woher die Spannung kommt' },
            question: {
              en: 'Which part gives the voltage in this circuit?\nChoose an answer and press “Check”. A wrong one is fine: the page says why it is wrong, and you try again.',
              de: 'Welches Bauteil liefert in dieser Schaltung die Spannung?\nWähle eine Antwort und drücke „Prüfen“. Eine falsche ist kein Problem: Die Seite sagt, warum sie nicht stimmt, und du versuchst es noch einmal.',
            },
            check: {
              type: 'choice',
              options: random.shuffle([
                { id: 'battery', text: { en: 'The battery', de: 'Die Batterie' }, right: true },
                {
                  id: 'bulb',
                  text: { en: 'The bulb', de: 'Die Glühlampe' },
                  why: { en: 'The bulb takes the energy and turns it into light; it gives none.', de: 'Die Glühlampe nimmt die Energie auf und macht Licht daraus; sie liefert keine.' },
                },
                {
                  id: 'wire',
                  text: { en: 'The wires', de: 'Die Leitungen' },
                  why: { en: 'The wires only connect the parts; here they have no resistance and no voltage of their own.', de: 'Die Leitungen verbinden nur die Bauteile; hier haben sie keinen Widerstand und keine eigene Spannung.' },
                },
              ]),
            },
            cards: ['quantities'],
            // The labels of the frames, which the figure's caption points to.
            clips: ['frame-card'],
            hints: [
              { text: { en: 'This is a thought prompt, the first of three tips. What would the torch do without its battery?', de: 'Das ist ein Denkanstoß, der erste von drei Tipps. Was täte die Taschenlampe ohne Batterie?' } },
              { text: { en: 'The second tip, a hint. It often links an info card, like this one.', de: 'Das ist der zweite Tipp, ein Hinweis. Oft verweist er auf eine Infokarte, wie dieser.' }, card: 'quantities' },
              { text: { en: 'The third tip, the approach: the source is the part with $U$ in the figure, the battery.', de: 'Das ist der dritte Tipp, der Ansatz: Die Quelle ist das Bauteil mit $U$ im Schaltbild, die Batterie.' } },
            ],
            solution: { en: 'The battery is the source; the bulb takes the energy.', de: 'Die Batterie ist die Quelle; die Glühlampe nimmt die Energie auf.' },
          },
        ],
      },
      {
        title: { en: 'b) Values with units', de: 'b) Werte mit Einheit' },
        task: { en: 'Calculate the current through the bulb.', de: 'Berechne den Strom durch die Glühlampe.' },
        stations: [
          {
            id: 'current',
            kind: 'A10',
            title: { en: 'Current $I$', de: 'Strom $I$' },
            question: {
              en: 'What current flows through the bulb? Type the number and its unit, such as 0.25 A.\nStuck? “Tip 1 of 3” opens the help one stage at a time.',
              de: 'Welcher Strom fließt durch die Glühlampe? Tippe die Zahl mit ihrer Einheit, etwa 0,25 A. Komma oder Punkt, beides geht.\nKommst du nicht weiter? „Tipp 1 von 3“ öffnet die Hilfe Stufe für Stufe.',
            },
            check: { type: 'value', part: LAMP, quantity: 'current' },
            placeholder: '0.25A',
            after: ['source'],
            cards: ['ohm'],
            hints: [
              { text: { en: 'Which law links voltage, current and resistance?', de: 'Welches Gesetz verbindet Spannung, Strom und Widerstand?' }, card: 'ohm' },
              { text: { en: "Ohm's law: $U = R \\cdot I$, solved for $I$.", de: 'Das ohmsche Gesetz: $U = R \\cdot I$, nach $I$ umgestellt.' }, card: 'ohm' },
              { text: { en: '$I = \\frac{U}{R}$', de: '$I = \\frac{U}{R}$' } },
            ],
            solution: say(
              (v) => `$I = \\frac{U}{R} = \\frac{${v.u}}{${v.r}}$`,
              (v) => `$I = \\frac{U}{R} = \\frac{${v.u}}{${v.r}}$`,
            ),
          },
          {
            id: 'milliamperes',
            kind: 'A14',
            title: { en: 'The current in milliamperes', de: 'Der Strom in Milliampere' },
            question: {
              en: 'Give the same current in milliamperes.\nPrefixes such as m and k work everywhere: 0.25 A and 250 mA are the same answer. Here mA is asked for.',
              de: 'Gib denselben Strom in Milliampere an.\nVorsätze wie m und k gehen überall: 0,25 A und 250 mA sind dieselbe Antwort. Hier ist mA gefragt.',
            },
            check: { type: 'value', part: LAMP, quantity: 'current', unit: 'mA' },
            placeholder: '250mA',
            after: ['current'],
            cards: ['units'],
            hints: [
              { text: { en: 'What does the “m” in mA stand for?', de: 'Wofür steht das „m“ in mA?' } },
              { text: { en: 'Milli is a thousandth: $1\\,\\mathrm{A} = 1000\\,\\mathrm{mA}$.', de: 'Milli ist ein Tausendstel: $1\\,\\mathrm{A} = 1000\\,\\mathrm{mA}$.' }, card: 'units' },
              { text: { en: 'Move the decimal point three places to the right.', de: 'Schiebe das Komma um drei Stellen nach rechts.' } },
            ],
            solution: { en: 'Multiply the value in amperes by 1000.', de: 'Multipliziere den Wert in Ampere mit 1000.' },
          },
        ],
      },
      {
        title: { en: 'c) Help and the solution', de: 'c) Hilfe und Lösung' },
        task: { en: 'Find out how the help works.', de: 'Finde heraus, wie die Hilfe funktioniert.' },
        stations: [
          {
            id: 'help',
            kind: 'A6',
            title: { en: 'The stages of help', de: 'Die Stufen der Hilfe' },
            question: {
              en: 'How many tips does a station have? Open them with “Tip 1 of 3” and count.\nAfter all tips, or three wrong tries, “Show the solution” appears; the record notes it.',
              de: 'Wie viele Tipps hat eine Station? Öffne sie mit „Tipp 1 von 3“ und zähle.\nNach allen Tipps oder drei falschen Versuchen erscheint „Lösung zeigen“; das Protokoll hält es fest.',
            },
            check: {
              type: 'choice',
              options: [
                { id: 'one', text: { en: 'One', de: 'Einen' }, why: { en: 'Open the first tip: a button for the next one appears.', de: 'Öffne den ersten Tipp: Ein Knopf für den nächsten erscheint.' } },
                { id: 'two', text: { en: 'Two', de: 'Zwei' }, why: { en: 'After the second tip there is one more.', de: 'Nach dem zweiten Tipp kommt noch einer.' } },
                { id: 'three', text: { en: 'Three', de: 'Drei' }, right: true },
              ],
            },
            after: ['source'],
            hints: [
              { text: { en: 'This is tip 1, the thought prompt: something to think about first.', de: 'Das ist Tipp 1, der Denkanstoß: etwas, worüber du zuerst nachdenkst.' } },
              { text: { en: 'This is tip 2, the hint: it points the way.', de: 'Das ist Tipp 2, der Hinweis: Er zeigt die Richtung.' } },
              { text: { en: 'This is tip 3, the approach, and the last one: three tips.', de: 'Das ist Tipp 3, der Ansatz, und der letzte: Es sind drei Tipps.' } },
            ],
            solution: { en: 'Three: a thought prompt, a hint, the approach.', de: 'Drei: ein Denkanstoß, ein Hinweis, der Ansatz.' },
          },
        ],
      },
    ],
    further: [
      {
        id: 'power',
        kind: 'A22',
        title: { en: 'The power of the bulb', de: 'Die Leistung der Glühlampe' },
        question: {
          en: 'Weiterdenken comes last: a question that goes one step further. What power does the bulb take?\nDone? “New task” gives the same task with other values.',
          de: 'Weiterdenken kommt zum Schluss: eine Frage, die einen Schritt weiter geht. Welche Leistung nimmt die Glühlampe auf?\nFertig? „Neue Aufgabe“ gibt dieselbe Aufgabe mit anderen Werten.',
        },
        check: { type: 'value', part: LAMP, quantity: 'power' },
        placeholder: '1W',
        after: ['current'],
        cards: ['power'],
        hints: [
          { text: { en: 'What links power, voltage and current?', de: 'Was verbindet Leistung, Spannung und Strom?' }, card: 'power' },
          { text: { en: 'Power is voltage times current.', de: 'Leistung ist Spannung mal Strom.' }, card: 'power' },
          { text: { en: '$P = U \\cdot I$', de: '$P = U \\cdot I$' } },
        ],
        solution: say(
          (v) => `$P = U \\cdot I = ${v.u} \\cdot ${v.i}$`,
          (v) => `$P = U \\cdot I = ${v.u} \\cdot ${v.i}$`,
        ),
      },
    ],
    cards: [QUANTITIES, OHM, POWER, UNITS],
    level: 1,
    welcome: {
      en: 'This lesson shows you around a worksheet. While you work on a station, orange frames mark the parts of the page it is about, and an arrow leads to each from a short text that says what to do there.\n\nRead the text, then do what it says. Once you no longer need a hint, click its text, frame or arrow to put it away. Each new station brings its own.',
      de: 'Diese Lektion zeigt dir, wie ein Arbeitsblatt funktioniert. Während du an einer Station arbeitest, markieren orangefarbene Rahmen die Teile der Seite, um die es geht, und ein Pfeil führt von einem kurzen Text dorthin, der sagt, was du dort tun kannst.\n\nLies den Text und tu, was er sagt. Brauchst du einen Hinweis nicht mehr, klick auf seinen Text, Rahmen oder Pfeil, dann verschwindet er. Jede neue Station bringt ihre eigenen.',
    },
    spotlights: {
      source: [
        { place: 'task', text: { en: 'The task: what happens, with its values.', de: 'Hier steht die Aufgabe: was passiert, und mit welchen Werten.' } },
        { place: 'figure', text: { en: 'Its circuit. A frame’s label says what it stands for.', de: 'Hier ist ihre Schaltung. Die Beschriftung eines Rahmens sagt, wofür er steht.' } },
        { place: 'check', text: { en: 'Choose an answer, then check it here.', de: 'Wähle eine Antwort, dann prüfe sie hier.' } },
        NEXT,
      ],
      current: [
        { place: 'input', text: { en: 'The number and its unit: 0.25 A or 250 mA.', de: 'Tippe hier die Zahl mit ihrer Einheit ein: 0,25 A oder 250 mA.' } },
        { place: 'tips', text: { en: 'Stuck? Help, one stage at a time.', de: 'Kommst du nicht weiter? Hier gibt es Hilfe, Stufe für Stufe.' } },
        NEXT,
      ],
      milliamperes: [
        { place: 'input', text: { en: 'The same current, here in mA.', de: 'Hier ist derselbe Strom in mA gefragt.' } },
        NEXT,
      ],
      help: [
        { place: 'tips', text: { en: 'Open the tips here and count them.', de: 'Öffne hier die Tipps und zähle sie.' } },
        { place: 'solution', text: { en: 'After three tips or three tries: the solution.', de: 'Nach drei Tipps oder drei Versuchen kannst du hier die Lösung ansehen.' } },
        NEXT,
      ],
      power: [
        { place: 'newTask', from: 'done', text: { en: 'Done? The same task with other values.', de: 'Fertig? Hier gibt es dieselbe Aufgabe mit anderen Werten.' } },
      ],
    },
  };
}

export const FIRST_STEPS: WorksheetGenerator = {
  id: 'intro-first-steps',
  family: 'T1',
  title: { en: 'First steps', de: 'Erste Schritte' },
  given: [{ id: 'any', label: { en: 'Voltage and resistance', de: 'Spannung und Widerstand' } }],
  make: makeFirstSteps,
};
