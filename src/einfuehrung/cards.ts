import type { InfoCard } from '@sdk/model';

/** The info cards of the shared Einführung: everyday quantities, no subject's own. */

export const RATE: InfoCard = {
  id: 'rate',
  title: { en: 'Per: a quantity for each unit of another', de: 'Pro: eine Größe je Einheit einer anderen' },
  body: [
    {
      en: 'A price per kilogram says what one kilogram costs; a speed in kilometres per hour how far you get in one hour.',
      de: 'Ein Preis pro Kilogramm sagt, was ein Kilogramm kostet; eine Geschwindigkeit in Kilometern pro Stunde, wie weit man in einer Stunde kommt.',
    },
    {
      en: 'For more than one unit, multiply: two kilograms cost twice the price per kilogram.',
      de: 'Für mehr als eine Einheit multipliziert man: Zwei Kilogramm kosten das Doppelte des Kilopreises.',
    },
  ],
  formula: '\\text{total} = \\text{rate} \\cdot \\text{amount}',
};

export const UNITS: InfoCard = {
  id: 'units',
  title: { en: 'Units and prefixes', de: 'Einheiten und Vorsätze' },
  body: [
    {
      en: 'A prefix in front of a unit multiplies it by a power of ten: kilo (k) a thousand, milli (m) a thousandth.',
      de: 'Ein Vorsatz vor einer Einheit vervielfacht sie mit einer Zehnerpotenz: Kilo (k) mit tausend, Milli (m) mit einem Tausendstel.',
    },
    {
      en: 'So $1\\,\\mathrm{kg} = 1000\\,\\mathrm{g}$ and $1\\,\\mathrm{km} = 1000\\,\\mathrm{m}$: move the decimal point three places. An hour has $60\\,\\mathrm{min}$.',
      de: 'Also ist $1\\,\\mathrm{kg} = 1000\\,\\mathrm{g}$ und $1\\,\\mathrm{km} = 1000\\,\\mathrm{m}$: Das Komma wandert um drei Stellen. Eine Stunde hat $60\\,\\mathrm{min}$.',
    },
  ],
  formula: '\\mathrm{k} = 10^{3} \\qquad \\mathrm{m} = 10^{-3}',
};

export const SPEED: InfoCard = {
  id: 'speed',
  title: { en: 'Average speed', de: 'Durchschnittsgeschwindigkeit' },
  body: [
    {
      en: 'The average speed $v$ is the distance $s$ covered divided by the time $t$ it took, in km/h or m/s.',
      de: 'Die Durchschnittsgeschwindigkeit $v$ ist die zurückgelegte Strecke $s$ geteilt durch die Zeit $t$, die das gedauert hat, in km/h oder m/s.',
    },
    {
      en: 'For a trip in several legs, add up the legs: the whole distance over the whole time.',
      de: 'Bei einer Fahrt in mehreren Abschnitten zählt man die Abschnitte zusammen: die ganze Strecke durch die ganze Zeit.',
    },
  ],
  formula: 'v = \\frac{s}{t}',
};
