import { valueStation, worked } from '@sdk/builders';
import type { Worksheet, WorksheetGenerator } from '@sdk/model';
import type { Random } from '@sdk/random';
import type { Spotlight } from '@sdk/subject';
import { both, type Language } from '@sdk/text';
import { num, stepped } from '@sdk/values';
import { RATE, UNITS } from './cards';

/**
 * T1 Erste Schritte: how a worksheet works, on apples bought at the market by the kilo. A choice,
 * a value with its unit, the same value in grams, the three stages of help, and Weiterdenken; the
 * texts say which button does what. Shared by every subject: no figure, nothing of a subject's own.
 */

/** Once a station is right: where the work goes on. */
const NEXT: Spotlight = {
  place: 'next',
  from: 'done',
  text: { en: 'Right! Go on here: open the next station.', de: 'Richtig! Hier geht es weiter: Öffne die nächste Station.' },
};

/** An amount of money in euros as a text writes it, with its cents: `3{,}90\,€`. */
export const money = (euros: number, language: Language) => {
  const fixed = euros.toFixed(2);
  return `${language === 'de' ? fixed.replace('.', '{,}') : fixed}\\,\\text{€}`;
};

/** The note paid with. */
const NOTE = 10;

export function makeFirstSteps(random: Random): Worksheet {
  // Prices in steps of 10 ct and masses in steps of 100 g: the cost comes out in whole cents, below the note.
  const price = stepped(random, 1.8, 3.9, 0.1);
  const mass = stepped(random, 1.2, 2.5, 0.1);
  const cost = Math.round(price * mass * 100) / 100;
  const change = Math.round((NOTE - cost) * 100) / 100;
  // In euros and kilograms as plain numbers: the engine has no euro.
  const names = { price: { en: '\\text{price}', de: '\\text{Kilopreis}' }, mass: 'm', cost: { en: '\\text{cost}', de: '\\text{Kosten}' }, note: { en: '\\text{note}', de: '\\text{Schein}' }, change: { en: '\\text{change}', de: '\\text{Wechselgeld}' } };
  const paid = worked('cost', '\\sym{price} \\cdot \\sym{mass}', { price: String(price), mass: String(mass) }, { names, unit: '€' });
  const kg = (l: Language) => `${num(mass, l)}\\,\\mathrm{kg}`;
  const perKilo = (l: Language) => `${money(price, l).replace('\\,\\text{€}', '')}\\,\\tfrac{\\text{€}}{\\mathrm{kg}}`;
  return {
    id: 'intro-first-steps',
    family: 'T1',
    title: { en: 'First steps', de: 'Erste Schritte' },
    intro: {
      en: 'Left the task, right the stations, one after another.',
      de: 'Links die Aufgabe, rechts die Stationen, eine nach der anderen.',
    },
    learn: [
      { en: 'How a worksheet is laid out', de: 'Wie ein Arbeitsblatt aufgebaut ist' },
      { en: 'How to check an answer', de: 'Wie du eine Antwort prüfst' },
      { en: 'How to enter a value with its unit', de: 'Wie du einen Wert mit Einheit eingibst' },
      { en: 'How to get help, up to the solution', de: 'Wie du Hilfe bekommst, bis hin zur Lösung' },
      { en: 'What Weiterdenken is for', de: 'Wofür „Weiterdenken“ da ist' },
    ],
    scenario: {
      en: `At the market, apples cost $${perKilo('en')}$. You put $${kg('en')}$ of them in your bag and pay with a $${NOTE}\\,\\text{€}$ note.`,
      de: `Auf dem Markt kosten Äpfel $${perKilo('de')}$. Du packst $${kg('de')}$ davon in deine Tasche und zahlst mit einem $${NOTE}$-Euro-Schein.`,
    },
    parts: [
      {
        title: { en: 'a) Choosing an answer', de: 'a) Eine Antwort wählen' },
        task: { en: 'Read the task card.', de: 'Lies die Aufgabe.' },
        stations: [
          {
            id: 'price',
            kind: 'A6',
            title: { en: 'What the price says', de: 'Was der Preis sagt' },
            question: {
              en: 'What does the price “per kilogram” tell you?\nChoose an answer and press “Check”. A wrong one is fine: the page says why it is wrong, and you try again.',
              de: 'Was sagt dir der Preis „pro Kilogramm“?\nWähle eine Antwort und drücke „Prüfen“. Eine falsche ist kein Problem: Die Seite sagt, warum sie nicht stimmt, und du versuchst es noch einmal.',
            },
            check: {
              type: 'choice',
              options: random.shuffle([
                { id: 'kilo', text: { en: 'What one kilogram of apples costs', de: 'Was ein Kilogramm Äpfel kostet' }, right: true },
                {
                  id: 'bag',
                  text: { en: 'What your whole bag costs', de: 'Was deine ganze Tasche kostet' },
                  why: { en: 'Your bag holds more than one kilogram; the price is for one.', de: 'In deiner Tasche ist mehr als ein Kilogramm; der Preis gilt für eines.' },
                },
                {
                  id: 'apple',
                  text: { en: 'What one apple costs', de: 'Was ein Apfel kostet' },
                  why: { en: 'Apples are weighed here, not counted.', de: 'Die Äpfel werden hier gewogen, nicht gezählt.' },
                },
              ]),
            },
            cards: ['rate'],
            hints: [
              { text: { en: 'This is a thought prompt, the first of three tips. What does “per” mean in “per kilogram”?', de: 'Das ist ein Denkanstoß, der erste von drei Tipps. Was bedeutet „pro“ in „pro Kilogramm“?' } },
              { text: { en: 'The second tip, a hint. It often links an info card, like this one.', de: 'Das ist der zweite Tipp, ein Hinweis. Oft verweist er auf eine Infokarte, wie dieser.' }, card: 'rate' },
              { text: { en: 'The third tip, the approach: “per kilogram” means “for each kilogram”.', de: 'Das ist der dritte Tipp, der Ansatz: „Pro Kilogramm“ heißt „für jedes Kilogramm“.' } },
            ],
            solution: { en: 'The price is what one kilogram costs; more kilograms cost more.', de: 'Der Preis ist, was ein Kilogramm kostet; mehr Kilogramm kosten mehr.' },
          },
        ],
      },
      {
        title: { en: 'b) Values with units', de: 'b) Werte mit Einheit' },
        task: { en: 'Work out what your apples cost.', de: 'Rechne aus, was deine Äpfel kosten.' },
        stations: [
          valueStation({
            id: 'cost',
            title: { en: 'What the apples cost', de: 'Was die Äpfel kosten' },
            question: {
              en: 'What do your apples cost? Type the number and its unit, such as 4.50 €.\nStuck? “Tip 1 of 3” opens the help one stage at a time.',
              de: 'Was kosten deine Äpfel? Tippe die Zahl mit ihrer Einheit, etwa 4,50 €. Komma oder Punkt, beides geht.\nKommst du nicht weiter? „Tipp 1 von 3“ öffnet die Hilfe Stufe für Stufe.',
            },
            check: { expected: String(cost), currency: true },
            placeholder: '4.50 €',
            after: ['price'],
            cards: ['rate'],
            hints: [
              { en: 'You pay the price once for every kilogram.', de: 'Den Preis zahlst du einmal für jedes Kilogramm.' },
              { text: { en: 'Multiply the price per kilogram by the kilograms.', de: 'Multipliziere den Kilopreis mit den Kilogramm.' }, card: 'rate' },
              { en: 'cost = price per kilogram · mass', de: 'Kosten = Kilopreis · Masse' },
            ],
            solution: both((l) => `$${perKilo(l)} \\cdot ${kg(l)} = ${money(cost, l)}$`),
            working: [paid],
          }),
          valueStation({
            id: 'grams',
            kind: 'A14',
            title: { en: 'The apples in grams', de: 'Die Äpfel in Gramm' },
            question: {
              en: 'How heavy are your apples in grams?\nPrefixes such as k and m work everywhere: 1.5 kg and 1500 g are the same answer. Here g is asked for.',
              de: 'Wie schwer sind deine Äpfel in Gramm?\nVorsätze wie k und m gehen überall: 1,5 kg und 1500 g sind dieselbe Antwort. Hier ist g gefragt.',
            },
            check: { expected: `${mass}\\,\\mathrm{kg}`, unit: 'g' },
            placeholder: '1500 g',
            after: ['cost'],
            cards: ['units'],
            hints: [
              { en: 'What does the “k” in kg stand for?', de: 'Wofür steht das „k“ in kg?' },
              { text: { en: 'Kilo is a thousand: $1\\,\\mathrm{kg} = 1000\\,\\mathrm{g}$.', de: 'Kilo ist tausend: $1\\,\\mathrm{kg} = 1000\\,\\mathrm{g}$.' }, card: 'units' },
              { en: 'Move the decimal point three places to the right.', de: 'Schiebe das Komma um drei Stellen nach rechts.' },
            ],
            solution: { en: 'Multiply the mass in kilograms by 1000.', de: 'Multipliziere die Masse in Kilogramm mit 1000.' },
            working: [worked('mass', '\\sym{mass}', { mass: `${mass}\\,\\mathrm{kg}` }, { names, unit: 'g' })],
          }),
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
            after: ['price'],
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
      valueStation({
        id: 'change',
        kind: 'A22',
        title: { en: 'Your change', de: 'Dein Wechselgeld' },
        question: {
          en: `Weiterdenken comes last: a question that goes one step further. How much change do you get back from the $${NOTE}\\,\\text{€}$ note?\nDone? “New task” gives the same task with other values.`,
          de: `Weiterdenken kommt zum Schluss: eine Frage, die einen Schritt weiter geht. Wie viel Wechselgeld bekommst du auf den $${NOTE}$-Euro-Schein zurück?\nFertig? „Neue Aufgabe“ gibt dieselbe Aufgabe mit anderen Werten.`,
        },
        check: { expected: String(change), currency: true },
        placeholder: '5.50 €',
        after: ['cost'],
        hints: [
          { en: 'The note pays for the apples; the rest comes back.', de: 'Der Schein bezahlt die Äpfel; der Rest kommt zurück.' },
          { en: 'Take the cost of the apples away from the note.', de: 'Zieh die Kosten der Äpfel vom Schein ab.' },
          { en: 'change = note − cost', de: 'Wechselgeld = Schein − Kosten' },
        ],
        solution: both((l) => `$${money(NOTE, l)} - ${money(cost, l)} = ${money(change, l)}$`),
        working: [paid, worked('change', '\\sym{note} - \\sym{cost}', { note: String(NOTE) }, { names, unit: '€' })],
      }),
    ],
    cards: [RATE, UNITS],
    level: 1,
    welcome: {
      en: 'While you work on a station, orange frames mark the parts of the page it is about, and an arrow leads to each from a short text that says what to do there.\n\nRead the text, then do what it says. Once you no longer need a hint, click its text, frame or arrow to put it away. Each new station brings its own.',
      de: 'Während du an einer Station arbeitest, markieren orangefarbene Rahmen die Teile der Seite, um die es geht, und ein Pfeil führt von einem kurzen Text dorthin, der sagt, was du dort tun kannst.\n\nLies den Text und tu, was er sagt. Brauchst du einen Hinweis nicht mehr, klick auf seinen Text, Rahmen oder Pfeil, dann verschwindet er. Jede neue Station bringt ihre eigenen.',
    },
    spotlights: {
      price: [
        { place: 'task', text: { en: 'The task: what happens, with its values.', de: 'Hier steht die Aufgabe: was passiert, und mit welchen Werten.' } },
        { place: 'check', text: { en: 'Choose an answer, then check it here.', de: 'Wähle eine Antwort, dann prüfe sie hier.' } },
        NEXT,
      ],
      cost: [
        { place: 'input', text: { en: 'The number and its unit: 4.50 €.', de: 'Tippe hier die Zahl mit ihrer Einheit ein: 4,50 €.' } },
        { place: 'tips', text: { en: 'Stuck? Help, one stage at a time.', de: 'Kommst du nicht weiter? Hier gibt es Hilfe, Stufe für Stufe.' } },
        NEXT,
      ],
      grams: [
        { place: 'input', text: { en: 'The same mass, here in g.', de: 'Hier ist dieselbe Masse in g gefragt.' } },
        NEXT,
      ],
      help: [
        { place: 'tips', text: { en: 'Open the tips here and count them.', de: 'Öffne hier die Tipps und zähle sie.' } },
        { place: 'solution', text: { en: 'After three tips or three tries: the solution.', de: 'Nach drei Tipps oder drei Versuchen kannst du hier die Lösung ansehen.' } },
        NEXT,
      ],
      change: [
        { place: 'newTask', from: 'done', text: { en: 'Done? The same task with other values.', de: 'Fertig? Hier gibt es dieselbe Aufgabe mit anderen Werten.' } },
      ],
    },
  };
}

export const FIRST_STEPS: WorksheetGenerator = {
  id: 'intro-first-steps',
  family: 'T1',
  title: { en: 'First steps', de: 'Erste Schritte' },
  summary: { en: 'Choose, type a value with its unit, use the hints: how a worksheet works.', de: 'Wählen, Werte mit Einheit eintippen, Tipps nutzen: so funktioniert ein Arbeitsblatt.' },
  given: [{ id: 'any', label: { en: 'Price and mass', de: 'Preis und Masse' } }],
  make: makeFirstSteps,
};
