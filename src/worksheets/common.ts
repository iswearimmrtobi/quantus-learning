import type { Localized } from '../texts';
import type { Station } from '../worksheet/model';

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
