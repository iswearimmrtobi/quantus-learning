import type { Localized } from '../texts';
import type { GivenValue, Named, Station } from '../worksheet/model';

/** What the generated worksheets share: the line under the title, the figure's caption, A11. */

export const INTRO: Localized = {
  en: 'Work it out yourself and check every step here. Help comes in stages: a thought prompt, then a hint, then the approach.',
  de: 'Löse die Aufgabe selbst und prüfe jeden Schritt hier. Hilfe gibt es in Stufen: erst ein Denkanstoß, dann ein Hinweis, dann der Ansatz.',
};

export const CAPTION: Localized = {
  en: 'Tap the label of a frame to see what it stands for.',
  de: 'Tippe auf die Beschriftung eines Rahmens, um zu sehen, wofür er steht.',
};

/** Example answers for an empty value input, by quantity. */
export const PLACEHOLDER = { current: '2.5A', voltage: '12V', power: '10W', resistance: '4.7Ohm' };

/** A11: any quantity of the solved circuit, once `after` is done. */
export const ownStation = (after: string[]): Station => ({
  id: 'own',
  kind: 'A11',
  title: { en: 'Your own intermediate result', de: 'Eigenes Zwischenergebnis' },
  question: {
    en: 'Went another way? Choose any part and quantity and check the value you got for it.',
    de: 'Einen anderen Weg gegangen? Wähle ein Bauteil und eine Größe und prüfe den Wert, den du dafür hast.',
  },
  check: { type: 'own' },
  placeholder: PLACEHOLDER.voltage,
  after,
  hints: [
    { text: { en: 'Which value did you work out first on your way?', de: 'Welchen Wert hast du auf deinem Weg zuerst ausgerechnet?' } },
    { text: { en: 'Every part has a current, a voltage and a power; a resistor also its resistance.', de: 'Jedes Bauteil hat einen Strom, eine Spannung und eine Leistung; ein Widerstand auch seinen Widerstand.' } },
    { text: { en: "Ohm's law links the three at each resistor.", de: 'An jedem Widerstand verbindet das ohmsche Gesetz die drei.' }, card: 'ohm' },
  ],
  solution: { en: 'The value of the quantity you chose:', de: 'Der Wert der gewählten Größe:' },
});

/**
 * A28 "What is asked?": the quantities the task asks for, a line each in the typed lines (from
 * level 2); the names typed join the learner's names. `after`: the stations it waits for.
 */
export const askedStation = (quantities: Named[], after: string[] = []): Station => ({
  id: 'asked',
  kind: 'A28',
  title: { en: 'What is asked?', de: 'Was ist gesucht?' },
  question: {
    en: 'Write down the symbols of the quantities the task asks for, a line each, such as $I$.',
    de: 'Schreibe die Formelzeichen der Größen auf, nach denen die Aufgabe fragt, eine Zeile je Größe, etwa $I$.',
  },
  check: { type: 'asked', quantities },
  placeholder: 'I',
  after,
  cards: ['quantities'],
  hints: [
    { text: { en: 'Read the tasks again: what are you to work out?', de: 'Lies die Teilaufgaben noch einmal: Was sollst du ausrechnen?' } },
    { text: { en: '“Calculate the current” asks for $I$; “which power” for $P$.', de: '„Berechnen Sie den Strom“ fragt nach $I$, „welche Leistung“ nach $P$.' }, card: 'quantities' },
    { text: { en: 'Take the symbol of each quantity, with the index the figure gives it.', de: 'Nimm das Formelzeichen jeder Größe, mit dem Index, den das Schaltbild ihr gibt.' } },
  ],
  solution: { en: 'The quantities asked:', de: 'Die gesuchten Größen:' },
});

/** A value the text gives (LaTeX, per language where it has a decimal comma) and its quantity. */
export interface Given extends Named {
  value: string | Localized;
  /** The words around it in the text. */
  note?: Localized;
}

/** Quantities offered beside the ones given, so the choice on level 1 is a choice. */
const DECOYS: Named[] = [
  { id: 'U', symbol: 'U' },
  { id: 'I', symbol: 'I' },
  { id: 'R', symbol: 'R' },
  { id: 'P', symbol: 'P' },
];

/**
 * A5 "What is given?": each value of the text to its quantity, chips on level 1 and typed lines
 * above. Beside the quantities given, the letters U, I, R, P that none of them has are offered.
 */
export function givenStation(given: Given[], card = 'quantities'): Station {
  const letters = new Set(given.map((g) => g.symbol[0]));
  const symbols: Named[] = [...given.map(({ id, symbol, names }) => ({ id, symbol, ...(names ? { names } : {}) })), ...DECOYS.filter((d) => !letters.has(d.symbol))];
  const items: GivenValue[] = given.map((g) => ({ value: g.value, ...(g.note ? { note: g.note } : {}), answers: [g.id] }));
  return {
    id: 'given',
    kind: 'A5',
    title: { en: 'What is given?', de: 'Was ist gegeben?' },
    question: { en: 'Which quantity does each value from the text stand for?', de: 'Für welche Größe steht jeder Wert aus dem Text?' },
    check: { type: 'assign', symbols, items },
    cards: [card],
    hints: [
      { text: { en: 'Look at the unit of each value, and at the words around it in the text.', de: 'Sieh dir die Einheit jedes Werts an, und die Worte um ihn herum im Text.' } },
      { text: { en: 'Volts are a voltage, amperes a current, ohms a resistance, watts a power.', de: 'Volt ist eine Spannung, Ampere ein Strom, Ohm ein Widerstand, Watt eine Leistung.' }, card },
      { text: { en: 'Where there are several of a kind, the index says which part it belongs to.', de: 'Gibt es mehrere einer Art, sagt der Index, zu welchem Bauteil sie gehört.' } },
    ],
    solution: { en: 'Each value goes to its quantity:', de: 'Jeder Wert gehört zu seiner Größe:' },
  };
}
