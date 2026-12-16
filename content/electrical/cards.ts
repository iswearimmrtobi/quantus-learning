import { loop, parallel, part, series } from '@sdk/circuit';
import type { EditorElement } from '@quantus/circuit/model';
import type { InfoCard } from '@sdk/model';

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
  symbols: [
    { symbol: 'U', name: { en: 'voltage', de: 'Spannung' }, unit: '\\mathrm{V}' },
    { symbol: 'R', name: { en: 'resistance', de: 'Widerstand' }, unit: '\\Omega' },
    { symbol: 'I', name: { en: 'current', de: 'Strom' }, unit: '\\mathrm{A}' },
  ],
  more: [
    {
      en: 'A resistor is called ohmic when $R$ stays the same whatever the voltage: then $I$ grows in proportion to $U$, and the graph of $I$ over $U$ is a straight line through the origin. A lamp or an LED is not ohmic.',
      de: 'Ohmsch heißt ein Widerstand, wenn $R$ bei jeder Spannung gleich bleibt: Dann wächst $I$ im selben Verhältnis wie $U$, und die Kennlinie $I$ über $U$ ist eine Gerade durch den Ursprung. Eine Glühlampe oder eine LED ist nicht ohmsch.',
    },
    {
      en: 'Mind the prefixes: volts over kiloohms give milliamperes, milliamperes times kiloohms give volts.',
      de: 'Auf die Vorsätze achten: Volt durch Kiloohm ergibt Milliampere, Milliampere mal Kiloohm ergibt Volt.',
    },
  ],
  example: {
    en: 'A $4.7\\,\\mathrm{k\\Omega}$ resistor on $12\\,\\mathrm{V}$: $I = \\frac{12\\,\\mathrm{V}}{4.7\\,\\mathrm{k\\Omega}} \\approx 2.55\\,\\mathrm{mA}$.',
    de: 'Ein Widerstand von $4{,}7\\,\\mathrm{k\\Omega}$ an $12\\,\\mathrm{V}$: $I = \\frac{12\\,\\mathrm{V}}{4{,}7\\,\\mathrm{k\\Omega}} \\approx 2{,}55\\,\\mathrm{mA}$.',
  },
};

export const QUANTITIES: InfoCard = {
  id: 'quantities',
  title: { en: 'Voltage, current, resistance', de: 'Spannung, Strom, Widerstand' },
  body: [
    {
      en: 'The voltage $U$, in volts (V), is what drives charge through a circuit: the source provides it, and it drops across the parts.',
      de: 'Die Spannung $U$, in Volt (V), treibt die Ladung durch den Stromkreis: Die Quelle liefert sie, an den Bauteilen fällt sie ab.',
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
  symbols: [
    { symbol: 'U', name: { en: 'voltage', de: 'Spannung' }, unit: '\\mathrm{V}' },
    { symbol: 'I', name: { en: 'current', de: 'Strom' }, unit: '\\mathrm{A}' },
    { symbol: 'R', name: { en: 'resistance', de: 'Widerstand' }, unit: '\\Omega' },
    { symbol: 'Q', name: { en: 'charge', de: 'Ladung' }, unit: '\\mathrm{C} = \\mathrm{A\\,s}' },
  ],
  more: [
    {
      en: 'Behind the current is charge: $I = \\frac{Q}{t}$, the charge $Q$ in coulombs that passes a point in the time $t$. One ampere is one coulomb each second.',
      de: 'Hinter dem Strom steht die Ladung: $I = \\frac{Q}{t}$, die Ladung $Q$ in Coulomb, die in der Zeit $t$ an einer Stelle vorbeifließt. Ein Ampere ist ein Coulomb pro Sekunde.',
    },
  ],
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
  example: {
    en: '$3.3\\,\\mathrm{k\\Omega} \\cdot 2\\,\\mathrm{mA} = 3300\\,\\Omega \\cdot 0.002\\,\\mathrm{A} = 6.6\\,\\mathrm{V}$: kilo and milli cancel out.',
    de: '$3{,}3\\,\\mathrm{k\\Omega} \\cdot 2\\,\\mathrm{mA} = 3300\\,\\Omega \\cdot 0{,}002\\,\\mathrm{A} = 6{,}6\\,\\mathrm{V}$: Kilo und Milli heben sich auf.',
  },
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
      en: 'The energy a device uses is its power times the time it runs: watts times hours give watt-hours.',
      de: 'Die Energie, die ein Gerät aufnimmt, ist seine Leistung mal die Zeit, die es läuft: Watt mal Stunden ergibt Wattstunden.',
    },
  ],
  formula: 'P = U \\cdot I = R \\cdot I^2 = \\frac{U^2}{R} \\qquad W = P \\cdot t',
  symbols: [
    { symbol: 'P', name: { en: 'power', de: 'Leistung' }, unit: '\\mathrm{W}' },
    { symbol: 'U', name: { en: 'voltage', de: 'Spannung' }, unit: '\\mathrm{V}' },
    { symbol: 'I', name: { en: 'current', de: 'Strom' }, unit: '\\mathrm{A}' },
    { symbol: 'R', name: { en: 'resistance', de: 'Widerstand' }, unit: '\\Omega' },
    { symbol: 'W', name: { en: 'energy', de: 'Energie' }, unit: '\\mathrm{J} = \\mathrm{W\\,s}' },
    { symbol: 't', name: { en: 'time', de: 'Zeit' }, unit: '\\mathrm{s}' },
  ],
  more: [
    {
      en: 'Which form to use depends on what is given: with the current through a resistor $R \\cdot I^2$, with the voltage across it $\\frac{U^2}{R}$. Twice the voltage on a resistor drives twice the current, so the power grows four times.',
      de: 'Welche Form man nimmt, hängt davon ab, was gegeben ist: mit dem Strom durch einen Widerstand $R \\cdot I^2$, mit der Spannung an ihm $\\frac{U^2}{R}$. Doppelte Spannung an einem Widerstand treibt doppelten Strom, also wird die Leistung viermal so groß.',
    },
  ],
  example: {
    en: 'A rating plate gives the power at the rated voltage: a $2\\,\\mathrm{kW}$ kettle on $230\\,\\mathrm{V}$ draws $I = \\frac{P}{U} = \\frac{2000\\,\\mathrm{W}}{230\\,\\mathrm{V}} \\approx 8.7\\,\\mathrm{A}$.',
    de: 'Ein Typenschild nennt die Leistung bei Nennspannung: Ein Wasserkocher mit $2\\,\\mathrm{kW}$ an $230\\,\\mathrm{V}$ zieht $I = \\frac{P}{U} = \\frac{2000\\,\\mathrm{W}}{230\\,\\mathrm{V}} \\approx 8{,}7\\,\\mathrm{A}$.',
  },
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
      en: 'The voltages across the parts add up to the supply voltage, and the resistances add up to the total resistance. The largest share of the voltage drops across the largest resistance.',
      de: 'Die Spannungen an den Bauteilen ergeben zusammen die Versorgungsspannung, und die Widerstände addieren sich zum Gesamtwiderstand. Am größten Widerstand fällt der größte Teil der Spannung ab.',
    },
    {
      en: 'A fixed voltage $U_F$ drops across an LED whatever the current; the rest, $U - U_F$, drops across its series resistor, which sets the current.',
      de: 'An einer LED fällt eine feste Spannung $U_F$ ab, egal bei welchem Strom; an ihrem Vorwiderstand fällt der Rest ab, $U - U_F$, und er legt den Strom fest.',
    },
    {
      en: 'If one part breaks, the loop is open: no current flows anywhere.',
      de: 'Fällt ein Bauteil aus und unterbricht, ist der Kreis offen: Es fließt nirgends mehr Strom.',
    },
  ],
  formula: 'I = I_1 = I_2 \\qquad U = U_1 + U_2 \\qquad R_{\\mathrm{ges}} = R_1 + R_2',
  symbols: [
    { symbol: 'I', name: { en: 'current', de: 'Strom' }, unit: '\\mathrm{A}' },
    { symbol: 'U', name: { en: 'voltage', de: 'Spannung' }, unit: '\\mathrm{V}' },
    { symbol: 'R_{\\mathrm{ges}}', name: { en: 'total resistance', de: 'Gesamtwiderstand' }, unit: '\\Omega' },
  ],
  more: [
    {
      en: 'Each part gets the share of the voltage that it has of the resistance: $\\frac{U_1}{U} = \\frac{R_1}{R_{\\mathrm{ges}}}$. That is the voltage divider.',
      de: 'Jedes Bauteil bekommt den Anteil an der Spannung, den es am Widerstand hat: $\\frac{U_1}{U} = \\frac{R_1}{R_{\\mathrm{ges}}}$. Das ist der Spannungsteiler.',
    },
  ],
  example: {
    en: '$R_1 = 100\\,\\Omega$ and $R_2 = 200\\,\\Omega$ on $12\\,\\mathrm{V}$: $R_{\\mathrm{ges}} = 300\\,\\Omega$, $I = 40\\,\\mathrm{mA}$, $U_1 = 4\\,\\mathrm{V}$, $U_2 = 8\\,\\mathrm{V}$.',
    de: '$R_1 = 100\\,\\Omega$ und $R_2 = 200\\,\\Omega$ an $12\\,\\mathrm{V}$: $R_{\\mathrm{ges}} = 300\\,\\Omega$, $I = 40\\,\\mathrm{mA}$, $U_1 = 4\\,\\mathrm{V}$, $U_2 = 8\\,\\mathrm{V}$.',
  },
  figure: { elements: loop(SUPPLY, series([resistorOf('R1', '100\\Omega'), resistorOf('R2', '220\\Omega'), resistorOf('R3', '470\\Omega')])).elements },
};

export const PARALLEL_CARD: InfoCard = {
  id: 'parallel',
  title: { en: 'Parallel connection', de: 'Parallelschaltung' },
  body: [
    {
      en: 'In parallel every branch lies between the same two junctions: each part has the same voltage across it, the supply voltage.',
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
  symbols: [
    { symbol: 'U', name: { en: 'voltage', de: 'Spannung' }, unit: '\\mathrm{V}' },
    { symbol: 'I', name: { en: 'current', de: 'Strom' }, unit: '\\mathrm{A}' },
    { symbol: 'R_{\\mathrm{ges}}', name: { en: 'total resistance', de: 'Gesamtwiderstand' }, unit: '\\Omega' },
  ],
  more: [
    {
      en: 'For two resistors the total is their product over their sum: $R_{\\mathrm{ges}} = \\frac{R_1 R_2}{R_1 + R_2}$. It is always smaller than the smallest branch; $n$ equal resistors $R$ give $\\frac{R}{n}$.',
      de: 'Für zwei Widerstände ist der Gesamtwiderstand Produkt durch Summe: $R_{\\mathrm{ges}} = \\frac{R_1 R_2}{R_1 + R_2}$. Er ist immer kleiner als der kleinste Zweig; $n$ gleiche Widerstände $R$ ergeben $\\frac{R}{n}$.',
    },
  ],
  example: {
    en: '$100\\,\\Omega$ and $200\\,\\Omega$ on $12\\,\\mathrm{V}$: $I_1 = 120\\,\\mathrm{mA}$, $I_2 = 60\\,\\mathrm{mA}$, $I = 180\\,\\mathrm{mA}$, and $R_{\\mathrm{ges}} = \\frac{12\\,\\mathrm{V}}{180\\,\\mathrm{mA}} \\approx 66.7\\,\\Omega$.',
    de: '$100\\,\\Omega$ und $200\\,\\Omega$ an $12\\,\\mathrm{V}$: $I_1 = 120\\,\\mathrm{mA}$, $I_2 = 60\\,\\mathrm{mA}$, $I = 180\\,\\mathrm{mA}$, und $R_{\\mathrm{ges}} = \\frac{12\\,\\mathrm{V}}{180\\,\\mathrm{mA}} \\approx 66{,}7\\,\\Omega$.',
  },
  figure: { elements: loop(SUPPLY, parallel([resistorOf('R1', '100\\Omega'), resistorOf('R2', '220\\Omega'), resistorOf('R3', '470\\Omega')])).elements },
};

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

/** Kirchhoff's loop rule. */
export const LOOP_CARD: InfoCard = {
  id: 'loop',
  title: { en: 'Loop rule', de: 'Maschenregel' },
  body: [
    {
      en: 'Around every closed loop the voltages add up to zero. Going round in the loop’s direction, a voltage counts positive where its arrow points along, negative where it points against.',
      de: 'In jeder geschlossenen Masche ist die Summe der Spannungen null. Beim Umlauf in Richtung der Masche zählt eine Spannung positiv, wenn ihr Pfeil mitläuft, negativ, wenn er entgegen zeigt.',
    },
    {
      en: 'A circuit with $z$ branches and $k$ junctions needs $z - k + 1$ independent loops; the windows of the drawing are such loops.',
      de: 'Eine Schaltung mit $z$ Zweigen und $k$ Knoten braucht $z - k + 1$ unabhängige Maschen; die Fenster der Zeichnung sind solche Maschen.',
    },
  ],
  formula: '\\sum U = 0',
  more: [
    {
      en: 'The rule holds because a voltage is a difference of potential: going round a loop back to the start, every rise is matched by drops.',
      de: 'Die Regel gilt, weil eine Spannung eine Potenzialdifferenz ist: Wer einen Umlauf zurück zum Anfang geht, hat jeden Anstieg durch Abfälle wieder ausgeglichen.',
    },
  ],
  example: {
    en: 'A $12\\,\\mathrm{V}$ source, its arrow against the direction of the loop, with $U_1 = 4\\,\\mathrm{V}$ and $U_2 = 8\\,\\mathrm{V}$ along it: $-12\\,\\mathrm{V} + 4\\,\\mathrm{V} + 8\\,\\mathrm{V} = 0$.',
    de: 'Eine Quelle mit $12\\,\\mathrm{V}$, ihr Pfeil gegen den Umlaufsinn, und $U_1 = 4\\,\\mathrm{V}$ und $U_2 = 8\\,\\mathrm{V}$ mit ihm: $-12\\,\\mathrm{V} + 4\\,\\mathrm{V} + 8\\,\\mathrm{V} = 0$.',
  },
  figure: { elements: LOOP },
};

/** Reference arrows: the consumer and the generator system. */
export const ARROWS_CARD: InfoCard = {
  id: 'arrows',
  title: { en: 'Reference arrows', de: 'Zählpfeilsysteme' },
  body: [
    {
      en: 'An arrow says in which direction a current or voltage is counted. It may point either way: if the real direction is the other one, the value comes out negative.',
      de: 'Ein Pfeil sagt, in welche Richtung ein Strom oder eine Spannung gezählt wird. Er darf in jede Richtung zeigen: Ist die wirkliche Richtung die andere, kommt der Wert negativ heraus.',
    },
    {
      en: 'Consumer system (Verbraucherzählpfeilsystem): at a consumer the voltage arrow points with the current arrow, at a source against it; then $P = U \\cdot I$ is positive for what a consumer absorbs. The generator system (Erzeugerzählpfeilsystem) turns it round.',
      de: 'Verbraucherzählpfeilsystem: Am Verbraucher zeigt der Spannungspfeil mit dem Strompfeil, an der Quelle gegen ihn; dann ist $P = U \\cdot I$ positiv für das, was ein Verbraucher aufnimmt. Das Erzeugerzählpfeilsystem kehrt es um.',
    },
    {
      en: 'A source delivers power when the current leaves it at the plus terminal, and is charged when it enters there.',
      de: 'Eine Quelle gibt Leistung ab, wenn der Strom sie am Pluspol verlässt, und wird geladen, wenn er dort eintritt.',
    },
  ],
  formula: 'P = U \\cdot I',
};
