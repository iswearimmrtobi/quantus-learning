import { loop, parallel, part, series } from '../generate/circuit';
import type { InfoCard } from '../worksheet/model';

const resistorOf = (id: string, r: string) => part({ id, kind: 'resistor', r });
const SUPPLY = part({ id: 'U', kind: 'voltageSource', u: '12V' });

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

export const SERIES_CARD: InfoCard = {
  id: 'series',
  title: { en: 'Series connection', de: 'Reihenschaltung' },
  body: [
    {
      en: 'In series the parts lie one after another, with no branch between them: the same current flows through every part.',
      de: 'In Reihe liegen die Bauteile hintereinander, ohne Abzweig dazwischen: Durch jedes Bauteil fließt derselbe Strom.',
    },
    {
      en: 'The voltages across the parts add up to the supply voltage, and the resistances add up to the total resistance. The largest resistance takes the largest share of the voltage.',
      de: 'Die Spannungen an den Bauteilen ergeben zusammen die Versorgungsspannung, und die Widerstände addieren sich zum Gesamtwiderstand. Der größte Widerstand bekommt den größten Teil der Spannung.',
    },
    {
      en: 'An LED takes a fixed voltage $U_F$ whatever the current; its series resistor takes the rest, $U - U_F$, and sets the current.',
      de: 'Eine LED nimmt eine feste Spannung $U_F$, egal bei welchem Strom; ihr Vorwiderstand nimmt den Rest, $U - U_F$, und legt den Strom fest.',
    },
    {
      en: 'If one part breaks, the loop is open: no current flows anywhere.',
      de: 'Fällt ein Bauteil aus und unterbricht, ist der Kreis offen: Es fließt nirgends mehr Strom.',
    },
  ],
  formula: 'I = I_1 = I_2 \\qquad U = U_1 + U_2 \\qquad R_{\\mathrm{ges}} = R_1 + R_2',
  figure: { elements: loop(SUPPLY, series([resistorOf('R1', '100\\Omega'), resistorOf('R2', '220\\Omega'), resistorOf('R3', '470\\Omega')])).elements },
};

export const PARALLEL_CARD: InfoCard = {
  id: 'parallel',
  title: { en: 'Parallel connection', de: 'Parallelschaltung' },
  body: [
    {
      en: 'In parallel every branch lies between the same two junctions: each part has the same voltage, the supply voltage.',
      de: 'Parallel liegt jeder Zweig zwischen denselben zwei Knoten: An jedem Bauteil liegt dieselbe Spannung, die Versorgungsspannung.',
    },
    {
      en: 'The currents of the branches add up to the current from the supply, and so do their powers. Each branch draws its own current, as if the others were not there.',
      de: 'Die Ströme der Zweige ergeben zusammen den Strom aus der Versorgung, und ebenso ihre Leistungen. Jeder Zweig zieht seinen eigenen Strom, als gäbe es die anderen nicht.',
    },
    {
      en: 'Every branch added lowers the total resistance and raises the total current: that is what a fuse watches. If one branch breaks, the others carry on.',
      de: 'Jeder weitere Zweig senkt den Gesamtwiderstand und erhöht den Gesamtstrom: Den überwacht die Sicherung. Fällt ein Zweig aus, laufen die anderen weiter.',
    },
  ],
  formula: 'U = U_1 = U_2 \\qquad I = I_1 + I_2 \\qquad \\frac{1}{R_{\\mathrm{ges}}} = \\frac{1}{R_1} + \\frac{1}{R_2}',
  figure: { elements: loop(SUPPLY, parallel([resistorOf('R1', '100\\Omega'), resistorOf('R2', '220\\Omega'), resistorOf('R3', '470\\Omega')])).elements },
};
