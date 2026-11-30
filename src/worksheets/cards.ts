import type { InfoCard } from '../worksheet/model';

/** Info cards more than one worksheet links. */

export const OHM: InfoCard = {
  id: 'ohm',
  title: { en: "Ohm's law", de: 'Ohmsches Gesetz' },
  body: [
    {
      en: 'The voltage across a resistor is its resistance times the current through it. Any two of the three give the third.',
      de: 'Die Spannung an einem Widerstand ist sein Widerstand mal der Strom durch ihn. Aus zwei der drei Größen folgt die dritte.',
    },
  ],
  formula: 'U = R \\cdot I \\qquad I = \\frac{U}{R} \\qquad R = \\frac{U}{I}',
};
