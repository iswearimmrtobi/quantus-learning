import { scenarios, type Range } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * M1 Lineare Gleichungen: an everyday task that one linear equation in $x$ solves. Each scenario
 * is of a kind, which says how its equation is built; its text writes the values where it has
 * `{fee}`, `{price}`, … The unknown is always $x$, in `unit` (LaTeX).
 */
interface Common {
  id: string;
  /** The task, with the values in braces where they stand. */
  text: Both;
  /** What $x$ stands for. */
  unknown: Both;
  /** The question the solution answers. */
  question: Both;
  /** The unit of $x$, LaTeX. */
  unit: string;
  /** The values $x$ is drawn from, in `unit`. */
  x: Range;
}

/** A fixed fee once and a price for each unit: the total is given. {fee} + {price} · x = {total}. */
export interface Tariff extends Common {
  kind: 'tariff';
  fee: Range; // €
  price: Range; // € per unit
}

/** Two offers, each a fee and a price per unit: where do they cost the same? {feeA} + {priceA} · x = {feeB} + {priceB} · x. */
export interface Offers extends Common {
  kind: 'offers';
  /** The dearer price per unit is the second's; its fee is the smaller. */
  priceA: Range; // € per unit
  /** How much dearer the second offer is per unit. */
  more: Range; // € per unit
  feeB: Range; // €
}

/** A mass of one kind mixed with $x$ of another, at a price for the blend. {priceA} · {massA} + {priceB} · x = {priceMix} · ({massA} + x). */
export interface Mixing extends Common {
  kind: 'mixing';
  massA: Range; // kg
  priceA: Range; // € per kg
  priceB: Range; // € per kg
}

/** Two setting off towards each other at once: they meet after $x$. {speedA} · x + {speedB} · x = {distance}. */
export interface Meeting extends Common {
  kind: 'meeting';
  speedA: Range; // km/h
  speedB: Range; // km/h
}

export type Scenario = Tariff | Offers | Mixing | Meeting;

export default scenarios<Scenario>([
  {
    id: 'phone',
    kind: 'tariff',
    text: {
      en: 'A mobile tariff costs a base fee of {fee} a month and {price} for every minute phoned. In May the bill comes to {total}.',
      de: 'Ein Handytarif kostet eine Grundgebühr von {fee} im Monat und {price} für jede telefonierte Minute. Im Mai beträgt die Rechnung {total}.',
    },
    unknown: { en: 'the minutes phoned in May', de: 'die im Mai telefonierten Minuten' },
    question: { en: 'How many minutes were phoned in May?', de: 'Wie viele Minuten wurden im Mai telefoniert?' },
    unit: '\\mathrm{min}',
    fee: { from: 4, to: 12, step: 0.5 }, // €
    price: { from: 0.05, to: 0.15, step: 0.01 }, // € per minute
    x: { from: 40, to: 300, step: 5 }, // min
  },
  {
    id: 'electricity',
    kind: 'tariff',
    text: {
      en: 'An electricity tariff has a base price of {fee} a month and costs {price}. A flat’s bill for January is {total}.',
      de: 'Ein Stromtarif hat einen Grundpreis von {fee} im Monat und kostet {price}. Die Rechnung einer Wohnung für den Januar beträgt {total}.',
    },
    unknown: { en: 'the energy used in January', de: 'die im Januar verbrauchte Energie' },
    question: { en: 'How much energy did the flat use in January?', de: 'Wie viel Energie hat die Wohnung im Januar verbraucht?' },
    unit: '\\mathrm{kWh}',
    fee: { from: 8, to: 15, step: 0.5 }, // €
    price: { from: 0.28, to: 0.4, step: 0.01 }, // € per kWh
    x: { from: 150, to: 400, step: 10 }, // kWh
  },
  {
    id: 'tiles',
    kind: 'offers',
    text: {
      en: 'Two firms offer to tile a terrace. Firm A charges a flat {feeA} plus {priceA}; firm B a flat {feeB} plus {priceB}.',
      de: 'Zwei Firmen bieten an, eine Terrasse zu fliesen. Firma A verlangt pauschal {feeA} plus {priceA}, Firma B pauschal {feeB} plus {priceB}.',
    },
    unknown: { en: 'the area at which both cost the same', de: 'die Fläche, bei der beide gleich viel kosten' },
    question: { en: 'For what area do both firms cost the same?', de: 'Bei welcher Fläche kosten beide Firmen gleich viel?' },
    unit: '\\mathrm{m}^{2}',
    priceA: { from: 30, to: 45, step: 1 }, // € per m²
    more: { from: 4, to: 12, step: 1 }, // € per m²
    feeB: { from: 40, to: 150, step: 10 }, // €
    x: { from: 10, to: 60, step: 1 }, // m²
  },
  {
    id: 'fence',
    kind: 'offers',
    text: {
      en: 'A garden needs a new fence. One fitter charges {feeA} for the gate and {priceA} of fence; another {feeB} for the gate and {priceB}.',
      de: 'Ein Garten braucht einen neuen Zaun. Ein Handwerker verlangt {feeA} für das Tor und {priceA} Zaun, ein anderer {feeB} für das Tor und {priceB}.',
    },
    unknown: { en: 'the length of fence at which both cost the same', de: 'die Zaunlänge, bei der beide gleich viel kosten' },
    question: { en: 'For what length of fence do both cost the same?', de: 'Bei welcher Zaunlänge kosten beide gleich viel?' },
    unit: '\\mathrm{m}',
    priceA: { from: 20, to: 40, step: 1 }, // € per m
    more: { from: 3, to: 10, step: 1 }, // € per m
    feeB: { from: 150, to: 400, step: 10 }, // €
    x: { from: 8, to: 50, step: 1 }, // m
  },
  {
    id: 'coffee',
    kind: 'mixing',
    text: {
      en: 'A roastery mixes {massA} of a coffee at {priceA} with a cheaper coffee at {priceB}. The blend is to cost {priceMix}.',
      de: 'Eine Rösterei mischt {massA} eines Kaffees zu {priceA} mit einem günstigeren Kaffee zu {priceB}. Die Mischung soll {priceMix} kosten.',
    },
    unknown: { en: 'the mass of the cheaper coffee', de: 'die Masse des günstigeren Kaffees' },
    question: { en: 'How much of the cheaper coffee goes into the blend?', de: 'Wie viel vom günstigeren Kaffee kommt in die Mischung?' },
    unit: '\\mathrm{kg}',
    massA: { from: 2, to: 10, step: 1 }, // kg
    priceA: { from: 16, to: 24, step: 0.5 }, // € per kg
    priceB: { from: 8, to: 13, step: 0.5 }, // € per kg
    x: { from: 1, to: 12, step: 1 }, // kg
  },
  {
    id: 'nuts',
    kind: 'mixing',
    text: {
      en: 'For a trail mix, a shop takes {massA} of cashews at {priceA} and adds peanuts at {priceB}. The mix is to sell at {priceMix}.',
      de: 'Für ein Studentenfutter nimmt ein Laden {massA} Cashews zu {priceA} und gibt Erdnüsse zu {priceB} dazu. Die Mischung soll {priceMix} kosten.',
    },
    unknown: { en: 'the mass of the peanuts', de: 'die Masse der Erdnüsse' },
    question: { en: 'How many peanuts go into the mix?', de: 'Wie viele Erdnüsse kommen in die Mischung?' },
    unit: '\\mathrm{kg}',
    massA: { from: 1, to: 5, step: 0.5 }, // kg
    priceA: { from: 18, to: 26, step: 1 }, // € per kg
    priceB: { from: 4, to: 8, step: 0.5 }, // € per kg
    x: { from: 1, to: 8, step: 0.5 }, // kg
  },
  {
    id: 'cyclists',
    kind: 'meeting',
    text: {
      en: 'Two cyclists set off at the same time from two villages {distance} apart and ride towards each other, one at {speedA}, the other at {speedB}.',
      de: 'Zwei Radfahrer starten gleichzeitig in zwei Dörfern, die {distance} voneinander entfernt sind, und fahren aufeinander zu, der eine mit {speedA}, der andere mit {speedB}.',
    },
    unknown: { en: 'the time until they meet', de: 'die Zeit bis zum Treffen' },
    question: { en: 'After how long do they meet?', de: 'Nach welcher Zeit treffen sie sich?' },
    unit: '\\mathrm{h}',
    speedA: { from: 12, to: 25, step: 1 }, // km/h
    speedB: { from: 12, to: 25, step: 1 }, // km/h
    x: { from: 0.5, to: 3, step: 0.25 }, // h
  },
  {
    id: 'trains',
    kind: 'meeting',
    text: {
      en: 'Two trains leave two cities {distance} apart at the same time on the same line and travel towards each other, one at {speedA}, the other at {speedB}.',
      de: 'Zwei Züge fahren gleichzeitig in zwei Städten ab, die auf derselben Strecke {distance} voneinander entfernt sind, und fahren aufeinander zu, der eine mit {speedA}, der andere mit {speedB}.',
    },
    unknown: { en: 'the time until they pass each other', de: 'die Zeit, bis sie sich begegnen' },
    question: { en: 'After how long do the trains pass each other?', de: 'Nach welcher Zeit begegnen sich die Züge?' },
    unit: '\\mathrm{h}',
    speedA: { from: 60, to: 160, step: 10 }, // km/h
    speedB: { from: 60, to: 160, step: 10 }, // km/h
    x: { from: 0.5, to: 2.5, step: 0.25 }, // h
  },
]);
