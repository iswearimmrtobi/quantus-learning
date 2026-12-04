import { loop, part } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, engine, isNice, num, significant, stepped, volts, watts } from '../generate/values';
import type { Localized } from '../texts';
import type { InfoCard, Named, Station, Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { OHM, POWER, QUANTITIES, UNITS } from './cards';
import { askedStation, CAPTION, givenStation, INTRO, ownStation, PLACEHOLDER, type Given } from './common';
import { BREAKERS, componentStation } from './components';
import { capital, join, writer, type Language } from './text';

/**
 * B2 Power and energy: what a device draws is its power, $P = U \cdot I$ (and for a heating
 * element, whose resistance stays, $P = \frac{U^2}{R}$); its power over the time it runs is
 * energy, in kilowatt-hours, and energy has a price. A kettle used every day, a fan heater in winter, an e-car's charge, the
 * standby of a living room over a year, a solar panel's yield. The task gives the power from the
 * rating plate, the voltage and the current measured, or the energy a meter counted.
 */

interface Use {
  /** The hours it runs in the period. */
  hours: number;
  /** How the text says it runs. */
  text: Localized;
  /** The period: in English as "in …" ends a question (a year, one charge), in German the whole phrase (in einem Jahr, im Winter). */
  period: Localized;
}

export interface Scenario {
  id: string;
  setting: Localized;
  source: Localized;
  device: Localized;
  /** The load the figure's resistor stands for, as subject and as object. */
  names: Record<Language, { subject: string; object: string }>;
  u: number[];
  /** What it takes: a power in watts, or (for a measured current) a current in amperes; from, to, step. */
  power: [number, number, number];
  current: [number, number, number];
  use(random: Random): Use;
  /** The price of a kilowatt-hour, euros; from, to, step. */
  price: [number, number, number];
  /** The energy is sold (fed into the grid), not bought. */
  sells?: boolean;
  /** A21: what is chosen for it, if anything: the breaker of its circuit, or a home battery. */
  component?: 'breaker' | 'storage';
  /** It runs from a battery that stores this much, watt-hours (from, to, step): how long it lasts is asked. */
  battery?: [number, number, number];
  /**
   * Its load is a heating element, whose resistance stays when the voltage changes, named here:
   * its resistance, and what a lower voltage or another resistance does to the power, are asked.
   */
  heating?: Localized;
}

const hoursText = (hours: number, language: Language) => `${num(hours, language)}\\,\\mathrm{h}`;

export const SCENARIOS: Scenario[] = [
  {
    id: 'kettle',
    setting: { en: 'A kettle boils water for tea several times a day.', de: 'Ein Wasserkocher kocht mehrmals am Tag Wasser für Tee.' },
    source: { en: 'Socket', de: 'Steckdose' },
    device: { en: 'Kettle', de: 'Wasserkocher' },
    names: { en: { subject: 'the kettle', object: 'the kettle' }, de: { subject: 'der Wasserkocher', object: 'den Wasserkocher' } },
    u: [230],
    power: [1800, 3000, 200],
    current: [8, 13, 0.5],
    use(random) {
      const [times, minutes] = [random.int(2, 4), random.int(3, 5)];
      return {
        hours: significant((times * minutes * 365) / 60, 12),
        text: { en: `It runs ${times} times a day for ${minutes} minutes, all year.`, de: `Er läuft ${times}-mal am Tag ${minutes} Minuten lang, das ganze Jahr.` },
        period: { en: 'a year', de: 'in einem Jahr' },
      };
    },
    price: [0.28, 0.4, 0.01],
    component: 'breaker',
    heating: { en: 'the heating element of the kettle', de: 'das Heizelement des Wasserkochers' },
  },
  {
    id: 'heater',
    setting: { en: 'A fan heater warms a cold workshop in winter.', de: 'Ein Heizlüfter wärmt im Winter eine kalte Werkstatt.' },
    source: { en: 'Socket', de: 'Steckdose' },
    device: { en: 'Fan heater', de: 'Heizlüfter' },
    names: { en: { subject: 'the fan heater', object: 'the fan heater' }, de: { subject: 'der Heizlüfter', object: 'den Heizlüfter' } },
    u: [230],
    power: [1000, 2000, 500],
    current: [4, 9, 0.5],
    use(random) {
      const [hours, days] = [random.int(2, 4), random.pick([60, 90, 120])];
      return {
        hours: hours * days,
        text: { en: `It runs ${hours} hours a day on ${days} days of winter.`, de: `Er läuft ${hours} Stunden am Tag an ${days} Wintertagen.` },
        period: { en: 'the winter', de: 'im Winter' },
      };
    },
    price: [0.28, 0.4, 0.01],
    component: 'breaker',
    heating: { en: 'the heating element of the fan heater', de: 'das Heizelement des Heizlüfters' },
  },
  {
    id: 'car',
    setting: { en: 'An e-car charges overnight from a wallbox on one phase of the mains.', de: 'Ein E-Auto lädt über Nacht an einer Wallbox, an einer Phase des Netzes.' },
    source: { en: 'Wallbox', de: 'Wallbox' },
    device: { en: 'E-car', de: 'E-Auto' },
    names: { en: { subject: 'the car', object: 'the car' }, de: { subject: 'das Auto', object: 'das Auto' } },
    u: [230],
    power: [2300, 3680, 230],
    current: [10, 16, 1],
    use(random) {
      const hours = random.int(4, 8);
      return {
        hours,
        text: { en: `One charge takes ${hours} hours.`, de: `Eine Ladung dauert ${hours} Stunden.` },
        period: { en: 'one charge', de: 'für eine Ladung' },
      };
    },
    price: [0.28, 0.4, 0.01],
    component: 'breaker',
  },
  {
    id: 'standby',
    setting: {
      en: 'The television, the sound bar and the games console of a living room wait in standby when they are off.',
      de: 'Fernseher, Soundbar und Spielkonsole eines Wohnzimmers warten im Standby, wenn sie aus sind.',
    },
    source: { en: 'Socket strip', de: 'Steckdosenleiste' },
    device: { en: 'Standby', de: 'Standby' },
    names: { en: { subject: 'the standby', object: 'the standby' }, de: { subject: 'der Standby', object: 'den Standby' } },
    u: [230],
    power: [2, 15, 0.5],
    current: [0.01, 0.06, 0.005],
    use(random) {
      const hours = random.int(18, 22);
      return {
        hours: hours * 365,
        text: { en: `They are in standby ${hours} hours a day, all year.`, de: `Sie sind ${hours} Stunden am Tag im Standby, das ganze Jahr.` },
        period: { en: 'a year', de: 'in einem Jahr' },
      };
    },
    price: [0.28, 0.4, 0.01],
  },
  {
    id: 'solar',
    setting: {
      en: 'A solar panel on a balcony feeds the grid through an inverter, which loads it like a resistance.',
      de: 'Ein Solarmodul auf dem Balkon speist über einen Wechselrichter ins Netz; der belastet es wie ein Widerstand.',
    },
    source: { en: 'Solar panel', de: 'Solarmodul' },
    device: { en: 'Inverter', de: 'Wechselrichter' },
    names: { en: { subject: 'the inverter', object: 'the inverter' }, de: { subject: 'der Wechselrichter', object: 'den Wechselrichter' } },
    u: [30, 32, 34, 36, 38, 40],
    power: [300, 440, 20],
    current: [8, 12, 0.5],
    use(random) {
      const sun = random.int(3, 5);
      return {
        hours: sun * 30,
        text: {
          en: `In summer it gives as much as ${sun} hours of full sun a day, for a month of 30 days.`,
          de: `Im Sommer bringt es so viel wie ${sun} Stunden volle Sonne am Tag, einen Monat von 30 Tagen lang.`,
        },
        period: { en: 'the month', de: 'im Monat' },
      };
    },
    price: [0.06, 0.09, 0.005],
    sells: true,
    component: 'storage',
  },
  {
    id: 'motorhome',
    setting: {
      en: 'A motorhome stands overnight without shore power: the fridge, the lights and the heating fan run from the leisure battery.',
      de: 'Ein Wohnmobil steht über Nacht ohne Landstrom: Kühlschrank, Licht und Heizungsgebläse werden von der Bordbatterie versorgt.',
    },
    source: { en: 'Leisure battery', de: 'Bordbatterie' },
    device: { en: 'On-board loads', de: 'Bordnetz' },
    names: { en: { subject: 'the on-board supply', object: 'the on-board supply' }, de: { subject: 'das Bordnetz', object: 'das Bordnetz' } },
    u: [12],
    power: [60, 120, 5],
    current: [5, 10, 0.5],
    use(random) {
      const hours = random.int(10, 14);
      return {
        hours,
        text: { en: `The night lasts ${hours} hours.`, de: `Die Nacht dauert ${hours} Stunden.` },
        period: { en: 'one night', de: 'in einer Nacht' },
      };
    },
    price: [0.5, 0.8, 0.05],
    battery: [1000, 1500, 100],
  },
];

/** What the task gives: the rating plate, the voltage and current measured, or a meter's count. */
export const GIVEN: Variant[] = [
  { id: 'power', label: { en: 'Rating plate: voltage and power', de: 'Typenschild: Spannung und Leistung' } },
  { id: 'current', label: { en: 'Voltage and current measured', de: 'Spannung und Strom gemessen' } },
  { id: 'meter', label: { en: 'The energy a meter counted', de: 'Die Energie laut Zähler' } },
];

export const SOURCE = 'U';
export const DEVICE = 'R';

/** A task's values: voltage, power and current; the time it runs; the energy a meter shows, kWh; the price. */
export interface Drawn {
  u: number;
  p: number;
  i: number;
  use: Use;
  /** The energy in kWh, as a meter shows it: rounded to two digits for the meter variant. */
  kwh: number;
  price: number;
  /** The power as Quantus reads it, exactly. */
  exactP: string;
  /** What the full battery stores, watt-hours, where it runs from one. */
  wh?: number;
}

export function drawEnergy(random: Random, scenario: Scenario, given: string): Drawn {
  return drawUntil(
    () => {
      const drawn = drawDevice();
      return scenario.battery ? { ...drawn, wh: stepped(random, ...scenario.battery) } : drawn;
    },
    // Some cents at least; an e-car's charge or a heater's winter not more than a few hundred euros.
    (d) => d.kwh * d.price >= 0.5 && d.kwh * d.price < 1000 && (given !== 'meter' || isNice(d.kwh, 2)),
  );

  function drawDevice(): Drawn {
    const u = random.pick(scenario.u);
    const use = scenario.use(random);
    const price = stepped(random, ...scenario.price);
    if (given === 'current') {
      const i = stepped(random, ...scenario.current);
      const p = significant(u * i, 12);
      return { u, p, i, use, price, kwh: significant((p * use.hours) / 1000, 12), exactP: `${u}\\cdot ${i}\\,\\mathrm{W}` };
    }
    const p = stepped(random, ...scenario.power);
    if (given === 'meter') {
      // A meter shows the energy to two digits; the power is what gives exactly that.
      const kwh = significant((p * use.hours) / 1000, 2);
      const exact = significant((kwh * 1000) / use.hours, 12);
      return { u, p: exact, i: significant(exact / u, 12), use, price, kwh, exactP: `\\frac{${significant(kwh * 1000, 12)}}{${use.hours}}\\,\\mathrm{W}` };
    }
    return { u, p, i: significant(p / u, 12), use, price, kwh: significant((p * use.hours) / 1000, 12), exactP: engine(watts(p)) };
  }
}

/** The energy in the period, as Quantus reads it. */
export const energyOf = (d: Drawn) => `${d.exactP}\\cdot ${d.use.hours}\\,\\mathrm{h}`;
/** The cost (or the earnings) in euros, as a plain number. */
export const costOf = (d: Drawn) => `${energyOf(d)}\\cdot\\frac{${d.price}}{1\\,\\mathrm{kWh}}`;

/** Home batteries by what they store, watt-hours. */
const STORAGE = [500, 1000, 1500, 2000, 2500, 3000, 4000, 5000];

const ENERGY_CARD: InfoCard = {
  id: 'energy',
  title: { en: 'Energy and the kilowatt-hour', de: 'Energie und die Kilowattstunde' },
  body: [
    {
      en: 'A device that draws the power $P$ for the time $t$ uses the energy $W = P \\cdot t$. Watts times hours give watt-hours.',
      de: 'Ein Gerät, das die Leistung $P$ während der Zeit $t$ aufnimmt, nimmt die Energie $W = P \\cdot t$ auf. Watt mal Stunden ergibt Wattstunden.',
    },
    {
      en: 'Electricity is counted in kilowatt-hours: $1\\,\\mathrm{kWh}$ is one kilowatt for one hour, or $3.6\\,\\mathrm{MJ}$.',
      de: 'Strom wird in Kilowattstunden gezählt: $1\\,\\mathrm{kWh}$ ist ein Kilowatt eine Stunde lang, oder $3{,}6\\,\\mathrm{MJ}$.',
    },
    {
      en: 'A small power over a long time adds up: $5\\,\\mathrm{W}$ of standby all year is about $44\\,\\mathrm{kWh}$.',
      de: 'Eine kleine Leistung über lange Zeit summiert sich: $5\\,\\mathrm{W}$ Standby das ganze Jahr sind etwa $44\\,\\mathrm{kWh}$.',
    },
  ],
  formula: 'W = P \\cdot t \\qquad 1\\,\\mathrm{kWh} = 1000\\,\\mathrm{W} \\cdot 3600\\,\\mathrm{s} = 3{,}6\\,\\mathrm{MJ}',
};

const COST_CARD: InfoCard = {
  id: 'cost',
  title: { en: 'What electricity costs', de: 'Was Strom kostet' },
  body: [
    {
      en: 'The supplier charges for every kilowatt-hour: the cost is the energy in kWh times the price of one kWh.',
      de: 'Der Versorger berechnet jede Kilowattstunde: Die Kosten sind die Energie in kWh mal der Preis einer kWh.',
    },
    {
      en: 'Fed into the grid, a kilowatt-hour earns much less than it costs to buy: using one’s own solar power saves more than selling it.',
      de: 'Ins Netz eingespeist bringt eine Kilowattstunde viel weniger, als sie im Einkauf kostet: Den eigenen Solarstrom selbst zu nutzen spart mehr, als ihn zu verkaufen.',
    },
  ],
  formula: '\\text{Kosten} = W \\cdot \\text{Preis} \\qquad 2\\,\\mathrm{kWh} \\cdot 0{,}35\\,\\tfrac{\\text{€}}{\\mathrm{kWh}} = 0{,}70\\,\\text{€}',
};

/** What a battery stores as a text writes it: `1200\,\mathrm{Wh}`. */
const storedText = (wh: number) => `${wh}\\,\\mathrm{Wh}`;

/** How long the full battery runs the device, as Quantus reads it. */
export const lastsOf = (d: Drawn) => `\\frac{${storedText(d.wh!)}}{${d.exactP}}`;

/** A price per kWh as a text writes it: `0{,}35\,€/kWh`. */
const priceText = (price: number, language: Language) => `${num(price, language)}\\,\\text{€}/\\mathrm{kWh}`;

function scenarioText(scenario: Scenario, d: Drawn, given: string): Localized {
  const say = writer({ u: volts(d.u), p: watts(d.p), i: amperes(d.i) });
  const { en, de } = scenario.names;
  const known =
    given === 'current'
      ? say((v) => `${capital(en.subject)} gets $${v.u}$ and draws $${v.i}$.`, (v) => `${capital(de.subject)} liegt an $${v.u}$ und nimmt $${v.i}$ auf.`)
      : given === 'meter'
        ? say(
            (v) => `${capital(en.subject)} runs at $${v.u}$. An energy meter counts $${num(d.kwh, 'en')}\\,\\mathrm{kWh}$ in ${d.use.period.en}.`,
            (v) => `${capital(de.subject)} liegt an $${v.u}$. Ein Energiezähler zählt ${d.use.period.de} $${num(d.kwh, 'de')}\\,\\mathrm{kWh}$.`,
          )
        : say((v) => `${capital(en.subject)} takes $${v.p}$ at $${v.u}$.`, (v) => `${capital(de.subject)} nimmt bei $${v.u}$ eine Leistung von $${v.p}$ auf.`);
  const price = scenario.sells
    ? { en: `Each kWh fed in earns $${priceText(d.price, 'en')}$.`, de: `Jede eingespeiste kWh bringt $${priceText(d.price, 'de')}$.` }
    : { en: `Electricity costs $${priceText(d.price, 'en')}$.`, de: `Strom kostet $${priceText(d.price, 'de')}$.` };
  const battery = d.wh ? { en: ` The full battery stores $W_B = ${storedText(d.wh)}$.`, de: ` Die volle Batterie speichert $W_B = ${storedText(d.wh)}$.` } : { en: '', de: '' };
  return {
    en: `${scenario.setting.en} ${known.en} ${d.use.text.en}${battery.en} ${price.en}`,
    de: `${scenario.setting.de} ${known.de} ${d.use.text.de}${battery.de} ${price.de}`,
  };
}

export function makeEnergy(random: Random, given: string): Worksheet {
  const scenario = random.pick(SCENARIOS);
  return energySheet(given, scenario, drawEnergy(random, scenario, given));
}

/** The worksheet of `scenario` with the values `d` drawn for it, as an exam part takes it too. */
export function energySheet(given: string, scenario: Scenario, d: Drawn): Worksheet {
  const { en, de } = scenario.names;
  const circuit = loop(
    part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(d.u)) }, { id: 'source' }),
    // By its rating plate; measured or metered, its resistance is open: the text does not give it.
    part(
      given === 'power'
        ? { id: DEVICE, kind: 'resistor', ratedU: engine(volts(d.u)), ratedP: d.exactP }
        : { id: DEVICE, kind: 'resistor', r: `\\frac{(${engine(volts(d.u))})^2}{${d.exactP}}` },
      { id: 'device' },
    ),
  );
  const [source, device] = ['source', 'device'].map((id) => circuit.frames.find((f) => f.id === id)!);
  const period = d.use.period;
  const hours = { en: hoursText(d.use.hours, 'en'), de: hoursText(d.use.hours, 'de') };
  const sells = !!scenario.sells;
  const moneyWord = sells ? { en: 'earn', de: 'bringen' } : { en: 'cost', de: 'kosten' };

  const first: Station =
    given === 'power'
      ? {
          id: 'current',
          kind: 'A10',
          title: { en: 'Current $I$', de: 'Strom $I$' },
          question: { en: `What current flows through ${en.object}?`, de: `Welcher Strom fließt durch ${de.object}?` },
          check: { type: 'value', part: DEVICE, quantity: 'current' },
          placeholder: PLACEHOLDER.current,
          cards: ['power'],
          hints: [
            { text: { en: 'What links power, voltage and current?', de: 'Was verbindet Leistung, Spannung und Strom?' }, card: 'power' },
            { text: { en: 'Power is voltage times current.', de: 'Leistung ist Spannung mal Strom.' }, card: 'power' },
            { text: { en: '$I = \\frac{P}{U}$', de: '$I = \\frac{P}{U}$' } },
          ],
          solution: { en: '$I = \\frac{P}{U}$', de: '$I = \\frac{P}{U}$' },
        }
      : {
          id: 'power',
          kind: 'A10',
          title: { en: 'Power $P$', de: 'Leistung $P$' },
          question: { en: `What power does ${en.subject} draw?`, de: `Welche Leistung nimmt ${de.subject} auf?` },
          check: { type: 'value', part: DEVICE, quantity: 'power' },
          placeholder: PLACEHOLDER.power,
          cards: given === 'meter' ? ['energy'] : ['power'],
          hints:
            given === 'meter'
              ? [
                  { text: { en: 'The meter counts energy: power over a time.', de: 'Der Zähler zählt Energie: Leistung über eine Zeit.' }, card: 'energy' },
                  { text: { en: `Over ${period.en} it runs $${hours.en}$.`, de: `${capital(period.de)} läuft das Gerät $${hours.de}$.` } },
                  { text: { en: '$P = \\frac{W}{t}$; kWh over hours give kW.', de: '$P = \\frac{W}{t}$; kWh durch Stunden ergibt kW.' } },
                ]
              : [
                  { text: { en: 'What links power, voltage and current?', de: 'Was verbindet Leistung, Spannung und Strom?' }, card: 'power' },
                  { text: { en: 'Power is voltage times current.', de: 'Leistung ist Spannung mal Strom.' }, card: 'power' },
                  { text: { en: '$P = U \\cdot I$', de: '$P = U \\cdot I$' } },
                ],
          solution: given === 'meter' ? { en: '$P = \\frac{W}{t}$', de: '$P = \\frac{W}{t}$' } : { en: '$P = U \\cdot I$', de: '$P = U \\cdot I$' },
        };

  // The resistance of a heating element, from what is given and the power; not for a load that only acts like one.
  const exactR = `\\frac{(${engine(volts(d.u))})^2}{${d.exactP}}`;
  const heating = scenario.heating;
  const resistance: Station | null = heating
    ? {
        id: 'resistance',
        kind: 'A10',
        title: { en: 'Resistance $R$', de: 'Widerstand $R$' },
        question: { en: `What resistance does ${heating.en} have?`, de: `Welchen Widerstand hat ${heating.de}?` },
        check: { type: 'value', part: DEVICE, quantity: 'resistance' },
        placeholder: PLACEHOLDER.resistance,
        after: [first.id],
        cards: ['power'],
        hints: [
          { text: { en: 'Which two of voltage, current and power do you know now?', de: 'Welche zwei von Spannung, Strom und Leistung kennst du jetzt?' } },
          { text: { en: "Ohm's law with the current, or the power with the voltage squared.", de: 'Das ohmsche Gesetz mit dem Strom, oder die Leistung mit der Spannung im Quadrat.' }, card: 'power' },
          { text: { en: '$R = \\frac{U}{I} = \\frac{U^2}{P}$', de: '$R = \\frac{U}{I} = \\frac{U^2}{P}$' } },
        ],
        solution: { en: '$R = \\frac{U^2}{P}$', de: '$R = \\frac{U^2}{P}$' },
      }
    : null;

  const energy: Station = {
    id: 'energy',
    kind: 'A10',
    title: { en: 'Energy $W$', de: 'Energie $W$' },
    question: { en: `How much energy is converted in ${period.en}? Give it in kilowatt-hours.`, de: `Wie viel Energie wird ${period.de} umgesetzt? Gib sie in Kilowattstunden an.` },
    check: { type: 'value', expected: energyOf(d), unit: 'kWh' },
    placeholder: '12kWh',
    after: [first.id],
    cards: ['energy'],
    hints: [
      { text: { en: 'How long does it run in all?', de: 'Wie lange läuft das Gerät insgesamt?' } },
      { text: { en: `$t = ${hours.en}$; energy is power times time.`, de: `$t = ${hours.de}$; Energie ist Leistung mal Zeit.` }, card: 'energy' },
      { text: { en: '$W = P \\cdot t$; watts times hours, then divided by 1000 for kWh.', de: '$W = P \\cdot t$; Watt mal Stunden, dann durch 1000 für kWh.' } },
    ],
    solution: { en: `$W = P \\cdot ${hours.en}$`, de: `$W = P \\cdot ${hours.de}$` },
  };
  const joules: Station = {
    id: 'joules',
    kind: 'A14',
    title: { en: 'In megajoules', de: 'In Megajoule' },
    question: { en: 'Physics measures energy in joules. Give the energy in megajoules.', de: 'Die Physik misst Energie in Joule. Gib die Energie in Megajoule an.' },
    check: { type: 'value', expected: energyOf(d), unit: 'MJ' },
    placeholder: '43MJ',
    after: [given === 'meter' ? first.id : 'energy'],
    cards: ['energy', 'units'],
    hints: [
      { text: { en: 'How many joules is one watt-hour?', de: 'Wie viele Joule sind eine Wattstunde?' } },
      { text: { en: 'A joule is a watt for a second; an hour has 3600 seconds.', de: 'Ein Joule ist ein Watt eine Sekunde lang; eine Stunde hat 3600 Sekunden.' }, card: 'units' },
      { text: { en: '$1\\,\\mathrm{kWh} = 3.6\\,\\mathrm{MJ}$', de: '$1\\,\\mathrm{kWh} = 3{,}6\\,\\mathrm{MJ}$' }, card: 'energy' },
    ],
    solution: { en: 'kWh times 3.6 gives MJ.', de: 'kWh mal 3,6 ergibt MJ.' },
  };
  const cost: Station = {
    id: 'cost',
    kind: 'A10',
    title: sells ? { en: 'What it earns', de: 'Was es bringt' } : { en: 'What it costs', de: 'Was es kostet' },
    question: {
      en: `How much does the energy of ${period.en} ${moneyWord.en}, in euros?`,
      de: `Wie viel ${sells ? 'bringt' : 'kostet'} die Energie ${period.de}, in Euro?`,
    },
    check: { type: 'value', expected: costOf(d), currency: true },
    placeholder: '12.50 €',
    after: [given === 'meter' ? first.id : 'energy'],
    cards: ['cost'],
    hints: [
      { text: { en: 'What is one kilowatt-hour worth?', de: 'Was ist eine Kilowattstunde wert?' } },
      { text: { en: 'The price is per kWh: count the kWh.', de: 'Der Preis gilt je kWh: Zähle die kWh.' }, card: 'cost' },
      { text: { en: 'Energy in kWh times the price.', de: 'Energie in kWh mal den Preis.' } },
    ],
    solution: { en: 'Energy in kWh times the price per kWh.', de: 'Energie in kWh mal den Preis je kWh.' },
  };

  const lasts: Station = {
    id: 'lasts',
    kind: 'A10',
    title: { en: 'How long the battery lasts', de: 'Wie lange die Batterie reicht' },
    question: { en: `How many hours can the full battery run ${en.object}?`, de: `Wie viele Stunden kann die volle Batterie ${de.object} versorgen?` },
    check: { type: 'value', expected: lastsOf(d) },
    placeholder: '10h',
    after: [first.id],
    cards: ['energy'],
    hints: [
      { text: { en: 'How much energy does the full battery hold?', de: 'Wie viel Energie steckt in der vollen Batterie?' } },
      { text: { en: 'It gives its energy away at the power the loads draw.', de: 'Sie gibt ihre Energie mit der Leistung ab, die die Verbraucher aufnehmen.' }, card: 'energy' },
      { text: { en: '$W = P \\cdot t$, solved for the time: $t = \\frac{W_B}{P}$.', de: '$W = P \\cdot t$, nach der Zeit aufgelöst: $t = \\frac{W_B}{P}$.' } },
    ],
    solution: { en: '$t = \\frac{W_B}{P}$', de: '$t = \\frac{W_B}{P}$' },
  };

  // The sub-tasks as on paper, each under its part.
  const tasks: Localized[] = [
    {
      en: `Calculate the ${given === 'power' ? 'current' : 'power'}${heating ? ' and the resistance of the heating element' : ''}.`,
      de: `Berechnen Sie ${given === 'power' ? 'den Strom' : 'die Leistung'}${heating ? ' und den Widerstand des Heizelements' : ''}.`,
    },
    given === 'meter'
      ? { en: `Write the energy in megajoules, and work out what it ${sells ? 'earns' : 'costs'}.`, de: `Geben Sie die Energie in Megajoule an, und berechnen Sie, was sie ${sells ? 'einbringt' : 'kostet'}.` }
      : {
          en: `Calculate the energy in ${period.en} and what it ${sells ? 'earns' : 'costs'}.`,
          de: `Berechnen Sie die Energie ${period.de} und was sie ${sells ? 'einbringt' : 'kostet'}.`,
        },
    ...(d.wh ? [{ en: 'Calculate how long the full battery lasts.', de: 'Berechnen Sie, wie lange die volle Batterie reicht.' }] : []),
  ];
  const sheet: Worksheet = {
    id: 'energy',
    family: 'B2',
    title: { en: 'Power and energy', de: 'Leistung und Energie' },
    intro: INTRO,
    scenario: scenarioText(scenario, d, given),
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      ...(given === 'power' ? {} : { open: [DEVICE] }),
      frames: [
        { ...source, label: scenario.source },
        { ...device, label: scenario.device },
      ],
      frameCards: { source: 'power', device: 'energy' },
      caption: CAPTION,
    },
    parts: [
      { title: { en: 'a) The device', de: 'a) Das Gerät' }, task: tasks[0], stations: [givenStation(givenOf(d, given)), askedStation(askedOf(d, given, scenario)), first, ...(resistance ? [resistance] : []), ownStation([])] },
      { title: { en: 'b) Energy and cost', de: 'b) Energie und Kosten' }, task: join(...tasks.slice(1)), stations: [...(given === 'meter' ? [] : [energy]), joules, cost, ...(d.wh ? [lasts] : [])] },
    ],
    further: [
      {
        id: 'price',
        kind: 'A22',
        title: { en: 'Another price', de: 'Ein anderer Preis' },
        question: sells
          ? { en: `The tariff rises by 2 ct per kWh. How much more does ${period.en} earn, in euros?`, de: `Die Vergütung steigt um 2 ct je kWh. Wie viel mehr bringt die Energie ${period.de}, in Euro?` }
          : { en: `The price rises by 5 ct per kWh. How much more does ${period.en} cost, in euros?`, de: `Der Preis steigt um 5 ct je kWh. Wie viel mehr kostet die Energie ${period.de}, in Euro?` },
        check: { type: 'value', expected: `${energyOf(d)}\\cdot\\frac{${sells ? 0.02 : 0.05}}{1\\,\\mathrm{kWh}}`, currency: true },
        placeholder: '1.20 €',
        after: ['cost'],
        cards: ['cost'],
        hints: [
          { text: { en: 'Does the energy change?', de: 'Ändert sich die Energie?' } },
          { text: { en: 'No: only each kWh is worth more.', de: 'Nein: Nur jede kWh ist mehr wert.' }, card: 'cost' },
          { text: { en: 'The kWh times the difference in price.', de: 'Die kWh mal den Preisunterschied.' } },
        ],
        solution: { en: 'Energy in kWh times the rise in price.', de: 'Energie in kWh mal die Preiserhöhung.' },
      },
      ...(resistance ? heatingFurther(d, exactR, en.object, de.object) : []),
    ],
    cards: [ENERGY_CARD, COST_CARD, POWER, UNITS, OHM, QUANTITIES],
  };
  const component = componentFor(scenario, d, first.id);
  if (component) sheet.parts.push({ title: { en: 'c) Choosing', de: 'c) Auswählen' }, stations: [component] });
  return sheet;
}

/** A5: the device's voltage, and its current, power or the energy counted, as the text gives them. */
function givenOf(d: Drawn, given: string): Given[] {
  const say = writer({ u: volts(d.u), p: watts(d.p), i: amperes(d.i) });
  const value = (key: 'u' | 'p' | 'i') => say((v) => v[key], (v) => v[key]);
  const second: Given =
    given === 'current'
      ? { id: 'I', symbol: 'I', value: value('i') }
      : given === 'meter'
        ? { id: 'W', symbol: 'W', names: ['W', 'E'], value: { en: `${num(d.kwh, 'en')}\\,\\mathrm{kWh}`, de: `${num(d.kwh, 'de')}\\,\\mathrm{kWh}` } }
        : { id: 'P', symbol: 'P', value: value('p') };
  const battery: Given[] = d.wh ? [{ id: 'WB', symbol: 'W_B', names: ['W_B', 'W_{\\mathrm{Bat}}', 'E_B'], value: storedText(d.wh) }] : [];
  return [{ id: 'U', symbol: 'U', value: value('u') }, second, ...battery];
}

/** A28: the device's current or power, a heating element's resistance, the energy where the meter does not give it, and how long a battery lasts. */
function askedOf(d: Drawn, given: string, scenario: Scenario): Named[] {
  const energy: Named = { id: 'W', symbol: 'W', names: ['W', 'E'] };
  const first: Named[] = [given === 'power' ? { id: 'I', symbol: 'I' } : { id: 'P', symbol: 'P' }, ...(scenario.heating ? [{ id: 'R', symbol: 'R' }] : [])];
  const asked: Named[] = given === 'meter' ? first : [...first, energy];
  return d.wh ? [...asked, { id: 't', symbol: 't', names: ['t', 't_B'] }] : asked;
}

/**
 * Weiterdenken for a heating element, whose resistance stays: the mains a tenth lower, and an
 * element of twice the resistance. The power goes with the square of the voltage, and inversely
 * with the resistance.
 */
/** `en` and `de`: the device as an object (accusative). */
function heatingFurther(d: Drawn, exactR: string, en: string, de: string): Station[] {
  const lower = significant(d.u * 0.9, 3);
  // As a resistance, so a change of voltage leaves it.
  const asResistor = { r: exactR, ratedU: undefined, ratedP: undefined };
  return [
    {
      id: 'lower',
      kind: 'A22',
      title: { en: 'A tenth less voltage', de: 'Ein Zehntel weniger Spannung' },
      question: writer({ lower: volts(lower) })(
        (v) => `At the end of a long cable only $${v.lower}$ reach ${en}. Does each quantity rise, fall or stay?`,
        (v) => `Am Ende eines langen Kabels kommen nur noch $${v.lower}$ an. Steigt, sinkt oder bleibt jede Größe?`,
      ),
      check: {
        type: 'tendency',
        changes: [
          { part: DEVICE, set: asResistor },
          { part: SOURCE, set: { u: engine(volts(lower)) } },
        ],
        quantities: [
          { id: 'R', symbol: 'R', part: DEVICE, quantity: 'resistance' },
          { id: 'I', symbol: 'I', part: DEVICE, quantity: 'current' },
          { id: 'P', symbol: 'P', part: DEVICE, quantity: 'power' },
        ],
      },
      after: ['resistance'],
      cards: ['power'],
      hints: [
        { text: { en: 'Which of the three belongs to the heating element itself?', de: 'Welche der drei Größen gehört zum Heizelement selbst?' } },
        { text: { en: 'Its resistance stays; with less voltage, less current flows.', de: 'Sein Widerstand bleibt; mit weniger Spannung fließt weniger Strom.' }, card: 'ohm' },
        { text: { en: '$P = U \\cdot I$: both factors are smaller, so $P = \\frac{U^2}{R}$ falls by about a fifth.', de: '$P = U \\cdot I$: Beide Faktoren werden kleiner, also sinkt $P = \\frac{U^2}{R}$ um etwa ein Fünftel.' } },
      ],
      solution: { en: '$R$ stays, $I$ falls by a tenth, $P$ by about a fifth: $0{.}9^2 = 0{.}81$.', de: '$R$ bleibt, $I$ sinkt um ein Zehntel, $P$ um etwa ein Fünftel: $0{,}9^2 = 0{,}81$.' },
    },
    {
      id: 'double',
      kind: 'A22',
      title: { en: 'Twice the resistance', de: 'Doppelter Widerstand' },
      question: {
        en: `A heating element of twice the resistance goes into ${en}, at the same voltage. What power does it draw?`,
        de: `In ${de} kommt ein Heizelement mit doppeltem Widerstand, an derselben Spannung. Welche Leistung nimmt es auf?`,
      },
      check: { type: 'value', part: DEVICE, quantity: 'power', changes: [{ part: DEVICE, set: { ...asResistor, r: `2\\cdot ${exactR}` } }] },
      placeholder: PLACEHOLDER.power,
      after: ['resistance'],
      cards: ['power'],
      hints: [
        { text: { en: 'At the same voltage, what does twice the resistance do to the current?', de: 'Was macht der doppelte Widerstand bei gleicher Spannung mit dem Strom?' } },
        { text: { en: 'Half the current flows, at the same voltage.', de: 'Es fließt der halbe Strom, bei gleicher Spannung.' }, card: 'ohm' },
        { text: { en: '$P = \\frac{U^2}{R}$: twice $R$ gives half the power.', de: '$P = \\frac{U^2}{R}$: doppeltes $R$ ergibt die halbe Leistung.' }, card: 'power' },
      ],
      solution: { en: 'Half the power: $P = \\frac{U^2}{2R}$.', de: 'Die halbe Leistung: $P = \\frac{U^2}{2R}$.' },
    },
  ];
}

/** A21: the breaker of the device's circuit, or the home battery that stores a day's yield. */
function componentFor(scenario: Scenario, d: Drawn, after: string): Station | null {
  const better = { en: 'That would do, but a smaller one does too.', de: 'Das ginge, aber ein kleineres reicht auch.' };
  if (scenario.component === 'breaker')
    return componentStation({
      id: 'rating',
      title: { en: 'The breaker', de: 'Der Leitungsschutzschalter' },
      question: {
        en: `${capital(scenario.names.en.subject)} gets a circuit of its own. Which breaker is the smallest that holds while it runs?`,
        de: `${capital(scenario.names.de.subject)} bekommt einen eigenen Stromkreis. Welcher Leitungsschutzschalter ist der kleinste, der hält, während er läuft?`,
      },
      ratings: BREAKERS,
      need: d.i,
      unit: 'A',
      after: [after],
      why: { low: { en: 'The device draws more current: this one would trip.', de: 'Das Gerät zieht mehr Strom: Dieser würde auslösen.' }, high: better, best: better },
      cards: ['power'],
      hints: [
        { text: { en: 'What does a breaker watch?', de: 'Was überwacht ein Leitungsschutzschalter?' } },
        { text: { en: 'The current: it trips when more flows than its rating.', de: 'Den Strom: Er löst aus, wenn mehr fließt als sein Nennstrom.' } },
        { text: { en: '$I = \\frac{P}{U}$; take the smallest rating of at least that.', de: '$I = \\frac{P}{U}$; nimm den kleinsten Nennstrom, der mindestens so groß ist.' }, card: 'power' },
      ],
      solution: { en: 'The smallest breaker rated for at least $I = \\frac{P}{U}$.', de: 'Der kleinste Schalter mit einem Nennstrom von mindestens $I = \\frac{P}{U}$.' },
    });
  if (scenario.component === 'storage') {
    const daily = significant((d.p * d.use.hours) / 30, 12);
    return componentStation({
      id: 'rating',
      title: { en: 'A home battery', de: 'Ein Heimspeicher' },
      question: {
        en: 'Rather than sell it, the household wants to store one day’s yield for the evening. Which battery is the smallest that holds it?',
        de: 'Statt ihn zu verkaufen, will der Haushalt den Ertrag eines Tages für den Abend speichern. Welcher Speicher ist der kleinste, der ihn fasst?',
      },
      ratings: STORAGE,
      need: daily,
      unit: 'Wh',
      after: [after],
      why: { low: { en: 'It is full before the day is over.', de: 'Er ist voll, bevor der Tag vorbei ist.' }, high: better, best: better },
      cards: ['energy'],
      hints: [
        { text: { en: 'How much energy comes in one day?', de: 'Wie viel Energie kommt an einem Tag?' } },
        { text: { en: 'A month’s yield over its 30 days.', de: 'Der Ertrag eines Monats durch seine 30 Tage.' }, card: 'energy' },
        { text: { en: 'Take the smallest battery of at least that many watt-hours.', de: 'Nimm den kleinsten Speicher mit mindestens so vielen Wattstunden.' } },
      ],
      solution: { en: 'The smallest battery of at least $P$ times the hours of full sun of one day.', de: 'Der kleinste Speicher mit mindestens $P$ mal den Stunden voller Sonne eines Tages.' },
    });
  }
  return null;
}

export const ENERGY: WorksheetGenerator = {
  id: 'energy',
  family: 'B2',
  title: { en: 'Power and energy', de: 'Leistung und Energie' },
  summary: { en: 'The power a device draws, and over time the kilowatt-hours and what they cost.', de: 'Die Leistung eines Geräts, und über die Zeit die Kilowattstunden und ihre Kosten.' },
  given: GIVEN,
  make: makeEnergy,
};
