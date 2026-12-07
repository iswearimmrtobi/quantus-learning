import { scenarios, type Range } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * M2 Formeln umstellen: a formula of three quantities, one the product of the other two
 * (`whole = factor · factor`), given in its usual form. The task gives two values and asks for
 * the third: the formula is rearranged for it, then the values go in.
 */

/** A quantity of the formula: its symbol and unit (LaTeX), and how the text names it. */
export interface Quantity {
  key: string;
  symbol: string;
  unit: string;
  name: Both;
}

/** A factor: its values are drawn, so that what is asked comes out with few digits. */
export interface Factor extends Quantity {
  values: Range;
}

/** A quantity the task may ask for: the text, with the other two values in braces, and the question. */
export interface Ask {
  key: string;
  text: Both;
  question: Both;
}

export interface Scenario {
  id: string;
  /** The formula as the task gives it, LaTeX. */
  formula: string;
  /** The quantity alone on its left. */
  alone: string;
  /** The product of the factors. */
  whole: Quantity;
  factors: [Factor, Factor];
  /** What it may ask: never the quantity alone already. */
  asks: Ask[];
}

export default scenarios<Scenario>([
  {
    id: 'speed',
    formula: 'v = \\frac{s}{t}',
    alone: 'v',
    whole: { key: 's', symbol: 's', unit: '\\mathrm{km}', name: { en: 'the distance', de: 'die Strecke' } },
    factors: [
      { key: 'v', symbol: 'v', unit: '\\tfrac{\\mathrm{km}}{\\mathrm{h}}', name: { en: 'the speed', de: 'die Geschwindigkeit' }, values: { from: 40, to: 120, step: 5 } },
      { key: 't', symbol: 't', unit: '\\mathrm{h}', name: { en: 'the time', de: 'die Zeit' }, values: { from: 0.5, to: 4, step: 0.25 } },
    ],
    asks: [
      {
        key: 't',
        text: { en: 'A coach covers {s} on the motorway at an average speed of {v}.', de: 'Ein Reisebus legt auf der Autobahn {s} mit einer Durchschnittsgeschwindigkeit von {v} zurück.' },
        question: { en: 'How long does the coach take?', de: 'Wie lange braucht der Bus?' },
      },
      {
        key: 's',
        text: { en: 'A coach drives for {t} on the motorway at an average speed of {v}.', de: 'Ein Reisebus fährt {t} lang auf der Autobahn, mit einer Durchschnittsgeschwindigkeit von {v}.' },
        question: { en: 'How far does the coach get?', de: 'Wie weit kommt der Bus?' },
      },
    ],
  },
  {
    id: 'density',
    formula: '\\rho = \\frac{m}{V}',
    alone: 'rho',
    whole: { key: 'm', symbol: 'm', unit: '\\mathrm{g}', name: { en: 'the mass', de: 'die Masse' } },
    factors: [
      { key: 'rho', symbol: '\\rho', unit: '\\tfrac{\\mathrm{g}}{\\mathrm{cm}^{3}}', name: { en: 'the density', de: 'die Dichte' }, values: { from: 2.7, to: 2.7, step: 0.1 } },
      { key: 'V', symbol: 'V', unit: '\\mathrm{cm}^{3}', name: { en: 'the volume', de: 'das Volumen' }, values: { from: 20, to: 400, step: 10 } },
    ],
    asks: [
      {
        key: 'V',
        text: { en: 'A part milled from aluminium weighs {m}. Aluminium has a density of {rho}.', de: 'Ein aus Aluminium gefrästes Bauteil wiegt {m}. Aluminium hat eine Dichte von {rho}.' },
        question: { en: 'What volume does the part have?', de: 'Welches Volumen hat das Bauteil?' },
      },
      {
        key: 'm',
        text: { en: 'A part milled from aluminium has a volume of {V}. Aluminium has a density of {rho}.', de: 'Ein aus Aluminium gefrästes Bauteil hat ein Volumen von {V}. Aluminium hat eine Dichte von {rho}.' },
        question: { en: 'How heavy is the part?', de: 'Wie schwer ist das Bauteil?' },
      },
    ],
  },
  {
    id: 'ohm',
    formula: 'U = R \\cdot I',
    alone: 'U',
    whole: { key: 'U', symbol: 'U', unit: '\\mathrm{V}', name: { en: 'the voltage', de: 'die Spannung' } },
    factors: [
      { key: 'R', symbol: 'R', unit: '\\Omega', name: { en: 'the resistance', de: 'der Widerstand' }, values: { from: 10, to: 200, step: 10 } },
      { key: 'I', symbol: 'I', unit: '\\mathrm{A}', name: { en: 'the current', de: 'der Strom' }, values: { from: 0.05, to: 0.5, step: 0.05 } },
    ],
    asks: [
      {
        key: 'R',
        text: { en: 'A resistor on a circuit board has {U} across it, and {I} flows through it.', de: 'An einem Widerstand auf einer Platine liegen {U}, und es fließen {I} durch ihn.' },
        question: { en: 'What is its resistance?', de: 'Welchen Widerstand hat er?' },
      },
      {
        key: 'I',
        text: { en: 'A resistor of {R} on a circuit board has {U} across it.', de: 'An einem Widerstand von {R} auf einer Platine liegen {U}.' },
        question: { en: 'What current flows through it?', de: 'Welcher Strom fließt durch ihn?' },
      },
    ],
  },
  {
    id: 'power',
    formula: 'P = U \\cdot I',
    alone: 'P',
    whole: { key: 'P', symbol: 'P', unit: '\\mathrm{W}', name: { en: 'the power', de: 'die Leistung' } },
    factors: [
      { key: 'U', symbol: 'U', unit: '\\mathrm{V}', name: { en: 'the voltage', de: 'die Spannung' }, values: { from: 12, to: 24, step: 12 } },
      { key: 'I', symbol: 'I', unit: '\\mathrm{A}', name: { en: 'the current', de: 'der Strom' }, values: { from: 2, to: 5, step: 0.5 } },
    ],
    asks: [
      {
        key: 'I',
        text: { en: 'A camping fridge takes {P} from a {U} supply.', de: 'Eine Campingkühlbox nimmt an einer Versorgung mit {U} eine Leistung von {P} auf.' },
        question: { en: 'What current does it draw?', de: 'Welchen Strom nimmt sie auf?' },
      },
      {
        key: 'U',
        text: { en: 'A camping fridge takes {P} and draws a current of {I}.', de: 'Eine Campingkühlbox nimmt eine Leistung von {P} auf; dabei fließt ein Strom von {I}.' },
        question: { en: 'At what voltage does it run?', de: 'An welcher Spannung läuft sie?' },
      },
    ],
  },
]);
