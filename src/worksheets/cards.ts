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

export const QUANTITIES: InfoCard = {
  id: 'quantities',
  title: { en: 'Voltage, current, resistance', de: 'Spannung, Strom, Widerstand' },
  body: [
    {
      en: 'The voltage $U$, in volts (V), is what drives charge through a circuit: the source provides it, the parts use it up.',
      de: 'Die Spannung $U$, in Volt (V), treibt die Ladung durch den Stromkreis: Die Quelle liefert sie, die Bauteile verbrauchen sie.',
    },
    {
      en: 'The current $I$, in amperes (A), is how much charge flows through a part each second. In a loop without branches it is the same everywhere.',
      de: 'Der Strom $I$, in Ampere (A), ist, wie viel Ladung pro Sekunde durch ein Bauteil fließt. In einem Kreis ohne Abzweig ist er überall gleich.',
    },
    {
      en: 'The resistance $R$, in ohms (Ω), is how strongly a part holds the current back. It belongs to the part: it stays when the voltage changes.',
      de: 'Der Widerstand $R$, in Ohm (Ω), ist, wie stark ein Bauteil den Strom hemmt. Er gehört zum Bauteil: Er bleibt, wenn sich die Spannung ändert.',
    },
  ],
  formula: '[U] = \\mathrm{V} \\qquad [I] = \\mathrm{A} \\qquad [R] = \\Omega = \\frac{\\mathrm{V}}{\\mathrm{A}}',
};

export const UNITS: InfoCard = {
  id: 'units',
  title: { en: 'Units and prefixes', de: 'Einheiten und Vorsätze' },
  body: [
    {
      en: 'A prefix in front of a unit multiplies it by a power of ten: kilo (k) a thousand, mega (M) a million, milli (m) a thousandth, micro (µ) a millionth.',
      de: 'Ein Vorsatz vor einer Einheit vervielfacht sie mit einer Zehnerpotenz: Kilo (k) mit tausend, Mega (M) mit einer Million, Milli (m) mit einem Tausendstel, Mikro (µ) mit einem Millionstel.',
    },
    {
      en: 'To convert, move the decimal point three places per step: $0.25\\,\\mathrm{A} = 250\\,\\mathrm{mA}$, $4700\\,\\Omega = 4.7\\,\\mathrm{k\\Omega}$.',
      de: 'Zum Umrechnen verschiebt man das Komma um drei Stellen je Stufe: $0{,}25\\,\\mathrm{A} = 250\\,\\mathrm{mA}$, $4700\\,\\Omega = 4{,}7\\,\\mathrm{k\\Omega}$.',
    },
    {
      en: 'Energy is often given in watt-hours: a power of one watt for one hour. $1\\,\\mathrm{kWh} = 1000\\,\\mathrm{Wh}$, and $1\\,\\mathrm{Wh} = 3600\\,\\mathrm{J}$.',
      de: 'Energie gibt man oft in Wattstunden an: ein Watt eine Stunde lang. $1\\,\\mathrm{kWh} = 1000\\,\\mathrm{Wh}$, und $1\\,\\mathrm{Wh} = 3600\\,\\mathrm{J}$.',
    },
  ],
  formula: '\\mathrm{M} = 10^{6} \\quad \\mathrm{k} = 10^{3} \\quad \\mathrm{m} = 10^{-3} \\quad \\mu = 10^{-6}',
};

export const POWER: InfoCard = {
  id: 'power',
  title: { en: 'Power and energy', de: 'Leistung und Energie' },
  body: [
    {
      en: 'Electric power is voltage times current, in watts (W). With Ohm’s law it can also be worked out from the resistance.',
      de: 'Elektrische Leistung ist Spannung mal Strom, in Watt (W). Mit dem ohmschen Gesetz lässt sie sich auch aus dem Widerstand berechnen.',
    },
    {
      en: 'The energy a device takes is its power times the time it runs: watts times hours give watt-hours.',
      de: 'Die Energie, die ein Gerät aufnimmt, ist seine Leistung mal die Zeit, die es läuft: Watt mal Stunden ergibt Wattstunden.',
    },
  ],
  formula: 'P = U \\cdot I = R \\cdot I^2 = \\frac{U^2}{R} \\qquad W = P \\cdot t',
};
