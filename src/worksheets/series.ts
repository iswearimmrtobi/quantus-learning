import { loop, part, series, type Net } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, engine, isNice, ohms, resistor, significant, stepped, tex, volts } from '../generate/values';
import type { Localized } from '../texts';
import type { Variant, Worksheet, WorksheetFrame, WorksheetGenerator } from '../worksheet/model';
import { OHM, POWER, SERIES_CARD } from './cards';
import { CAPTION, INTRO } from './common';
import { writer } from './text';

/**
 * B4 Series: parts one after another on one source, the same current through all. Fairy lights,
 * an LED with its series resistor (the LED a fixed drop), a seat heater's two stages, a garden lamp
 * at the end of a long cable. The task gives the resistances, or the current and all but one, or
 * the voltage measured across one part.
 */

/** A part in the chain: a resistor, or a fixed drop (an LED); its value in ohms or volts. */
export interface Link {
  id: string;
  /** Its symbol in texts, LaTeX. */
  symbol: string;
  drop?: boolean;
  value: number;
}

/** A chain as drawn: the supply voltage, the parts in order, the current. */
export interface Chain {
  u: number;
  links: Link[];
  i: number;
}

interface Scenario {
  id: string;
  setting: Localized;
  /** The supply's frame label. */
  source: Localized;
  /**
   * Frames around parts of the chain: label, members by id. A frame around one part goes on the
   * first, at the top, where its label is clear of the wires.
   */
  frames: { id: string; label: Localized; members: string[] }[];
  /** A chain of the kind, drawn from the scenario's ranges, with the current it takes. */
  draw(random: Random): Chain;
  /** The current the scenario allows: from, to, and the step a measured current has. */
  current: [number, number, number];
  /** The resistors the task leaves unknown when it gives the current (all lamps of a chain are one). */
  unknown: string[];
  /** The part whose voltage is measured, or asked for. */
  measured: string;
}

/** The current a chain takes from its supply. */
const currentOf = (u: number, links: Link[]) =>
  significant((u - links.filter((l) => l.drop).reduce((s, l) => s + l.value, 0)) / links.filter((l) => !l.drop).reduce((s, l) => s + l.value, 0), 12);

const chain = (u: number, links: Link[]): Chain => ({ u, links, i: currentOf(u, links) });

export const SCENARIOS: Scenario[] = [
  {
    id: 'lights',
    setting: { en: 'A string of fairy lights hangs in a window, its lamps one after another.', de: 'Eine Lichterkette hängt im Fenster, ihre Lämpchen eines hinter dem anderen.' },
    source: { en: 'Power supply', de: 'Netzteil' },
    frames: [{ id: 'lights', label: { en: 'Fairy lights', de: 'Lichterkette' }, members: ['R1', 'R2', 'R3', 'R4', 'R5'] }],
    draw(random) {
      const n = random.int(3, 5);
      const r = resistor(random, 10, 100);
      return chain(random.pick([12, 24]), Array.from({ length: n }, (_, k) => ({ id: `R${k + 1}`, symbol: `R_${k + 1}`, value: r })));
    },
    current: [0.05, 1, 0.05],
    unknown: ['R1', 'R2', 'R3', 'R4', 'R5'],
    measured: 'R1',
  },
  {
    id: 'led',
    setting: {
      en: 'An LED on a supply needs a series resistor $R_v$; the LED itself takes a fixed voltage $U_F$.',
      de: 'Eine LED an einem Netzteil braucht einen Vorwiderstand $R_v$; die LED selbst nimmt eine feste Spannung $U_F$.',
    },
    source: { en: 'Power supply', de: 'Netzteil' },
    frames: [{ id: 'led', label: { en: 'LED', de: 'LED' }, members: ['LED'] }],
    draw(random) {
      const uf = random.pick([2, 2.1, 3, 3.2]);
      const rv = resistor(random, 100, 1000);
      return chain(random.pick([5, 9, 12]), [
        { id: 'LED', symbol: 'U_F', drop: true, value: uf },
        { id: 'Rv', symbol: 'R_v', value: rv },
      ]);
    },
    current: [0.005, 0.025, 0.001],
    unknown: ['Rv'],
    measured: 'Rv',
  },
  {
    id: 'heater',
    setting: {
      en: 'A car seat heater has two heating elements in series; on its low stage both are on.',
      de: 'Eine Sitzheizung im Auto hat zwei Heizelemente in Reihe; auf der kleinen Stufe sind beide in Betrieb.',
    },
    source: { en: 'Car supply', de: 'Bordnetz' },
    frames: [{ id: 'seat', label: { en: 'Seat heater', de: 'Sitzheizung' }, members: ['R1', 'R2'] }],
    draw(random) {
      return chain(random.pick([12, 13.8]), [
        { id: 'R1', symbol: 'R_1', value: resistor(random, 1, 6.8) },
        { id: 'R2', symbol: 'R_2', value: resistor(random, 1, 6.8) },
      ]);
    },
    current: [0.5, 8, 0.1],
    unknown: ['R2'],
    measured: 'R1',
  },
  {
    id: 'cable',
    setting: {
      en: 'A garden lamp hangs at the end of a long cable; the cable’s two wires together act as a resistance $R_K$.',
      de: 'Eine Gartenlampe hängt am Ende eines langen Kabels; die beiden Adern des Kabels wirken zusammen wie ein Widerstand $R_K$.',
    },
    source: { en: 'Power supply', de: 'Netzteil' },
    frames: [{ id: 'lamp', label: { en: 'Lamp', de: 'Lampe' }, members: ['RL'] }],
    draw(random) {
      const rk = stepped(random, 0.2, 2, 0.1);
      return chain(random.pick([12, 24]), [
        { id: 'RL', symbol: 'R_L', value: resistor(random, 4.7, 33) },
        { id: 'RK', symbol: 'R_K', value: rk },
      ]);
    },
    current: [0.3, 5, 0.1],
    unknown: ['RK'],
    measured: 'RL',
  },
];

/** What the task gives: the supply voltage and every part; the current and all but the unknown; or one part's voltage. */
export const GIVEN: Variant[] = [
  { id: 'resistances', label: { en: 'Supply voltage and every part', de: 'Versorgungsspannung und alle Bauteile' } },
  { id: 'current', label: { en: 'Supply voltage, current, all parts but one', de: 'Versorgungsspannung, Strom, alle Bauteile bis auf eins' } },
  { id: 'voltage', label: { en: 'A part’s voltage, every part', de: 'Spannung an einem Bauteil, alle Bauteile' } },
];

/** The id of the supply. */
export const SOURCE = 'U';

/**
 * Draws a chain the variant can give: the current within the scenario's range; for a measured
 * current or voltage, the current one a meter shows, the unknown resistors or the supply then
 * worked out from it, exactly.
 */
function drawChain(random: Random, scenario: Scenario, given: string): Chain & { exact: Record<string, string>; exactU: string } {
  const [low, high, step] = scenario.current;
  return drawUntil(
    () => {
      const drawn = scenario.draw(random);
      const exact: Record<string, string> = Object.fromEntries(drawn.links.map((l) => [l.id, engine(l.drop ? volts(l.value) : ohms(l.value))]));
      if (given === 'resistances') return { ...drawn, exact, exactU: engine(volts(drawn.u)) };
      const i = stepped(random, low, high, step);
      const drops = drawn.links.filter((l) => l.drop).reduce((s, l) => s + l.value, 0);
      if (given === 'current') {
        // The unknown resistors share what the known ones and the drops leave of the supply voltage.
        const unknown = drawn.links.filter((l) => scenario.unknown.includes(l.id));
        const known = drawn.links.filter((l) => !l.drop && !scenario.unknown.includes(l.id)).reduce((s, l) => s + l.value, 0);
        const left = significant(drawn.u - drops - i * known, 12);
        const value = significant(left / i / unknown.length, 12);
        for (const l of unknown) exact[l.id] = `\\frac{${left}}{${significant(i * unknown.length, 12)}}\\Omega`;
        return { ...drawn, i, links: drawn.links.map((l) => (unknown.includes(l) ? { ...l, value } : l)), exact, exactU: engine(volts(drawn.u)) };
      }
      // A voltage measured across one part: the supply is what the chain takes at that current.
      const u = significant(drops + i * drawn.links.filter((l) => !l.drop).reduce((s, l) => s + l.value, 0), 12);
      return { ...drawn, u, i, exact, exactU: engine(volts(u)) };
    },
    (c) => {
      const measured = c.links.find((l) => l.id === scenario.measured)!;
      const unknown = c.links.find((l) => scenario.unknown.includes(l.id))!;
      return (
        c.i >= low &&
        c.i <= high &&
        (given !== 'current' || (unknown.value > 0 && isNice(c.i, 3))) &&
        (given !== 'voltage' || isNice(c.i * measured.value, 3))
      );
    },
  );
}

type Say = ReturnType<typeof writer<'u' | 'i' | 'um'>>;

/** The values the task gives, as a list: equal resistors once, `R_1 = R_2 = R_3 = 47 Ω`. */
function knownList(c: Chain, scenario: Scenario, given: string, language: string): string {
  const shown = c.links.filter((l) => given !== 'current' || !scenario.unknown.includes(l.id));
  const groups: { symbols: string[]; link: Link }[] = [];
  for (const link of shown) {
    const same = groups.find((g) => !g.link.drop && !link.drop && g.link.value === link.value);
    if (same) same.symbols.push(link.symbol);
    else groups.push({ symbols: [link.symbol], link });
  }
  return groups.map((g) => `$${g.symbols.join(' = ')} = ${tex(g.link.drop ? volts(g.link.value) : ohms(g.link.value), language)}$`).join(', ');
}

function scenarioText(scenario: Scenario, c: Chain, given: string, say: Say): Localized {
  const unknown = c.links.filter((l) => scenario.unknown.includes(l.id));
  const [first, last] = [unknown[0].symbol, unknown[unknown.length - 1].symbol];
  // Where every part is unknown (the lamps of a chain), the text says they are equal instead.
  const known = (language: 'en' | 'de') => {
    const list = knownList(c, scenario, given, language);
    if (list) return language === 'en' ? ` Known: ${list}.` : ` Bekannt: ${list}.`;
    return language === 'en' ? ` $${first}$ to $${last}$ are equal.` : ` $${first}$ bis $${last}$ sind gleich.`;
  };
  const list = { en: known('en'), de: known('de') };
  const measured = c.links.find((l) => l.id === scenario.measured)!;
  switch (given) {
    case 'current':
      return say(
        (v) => `${scenario.setting.en} The supply voltage is $U = ${v.u}$, and $I = ${v.i}$ flow.${list.en}`,
        (v) => `${scenario.setting.de} Es liegen $U = ${v.u}$ an, und es fließen $I = ${v.i}$.${list.de}`,
      );
    case 'voltage':
      return say(
        (v) => `${scenario.setting.en} A voltmeter across $${measured.symbol}$ shows $${v.um}$.${list.en}`,
        (v) => `${scenario.setting.de} Ein Voltmeter an $${measured.symbol}$ zeigt $${v.um}$.${list.de}`,
      );
    default:
      return say(
        (v) => `${scenario.setting.en} The supply voltage is $U = ${v.u}$.${list.en}`,
        (v) => `${scenario.setting.de} Es liegen $U = ${v.u}$ an.${list.de}`,
      );
  }
}

export function makeSeries(random: Random, given: string): Worksheet {
  const scenario = random.pick(SCENARIOS);
  const c = drawChain(random, scenario, given);
  const measured = c.links.find((l) => l.id === scenario.measured)!;
  const unknown = c.links.find((l) => scenario.unknown.includes(l.id))!;
  const say: Say = writer({ u: volts(c.u), i: amperes(c.i), um: volts(significant(c.i * measured.value, 12)) });
  const ids = new Set(c.links.map((l) => l.id));
  // The frames around parts, as far as the chain has them; around the whole chain for its own frame.
  const framed = scenario.frames.map((f) => ({ ...f, members: f.members.filter((id) => ids.has(id)) })).filter((f) => f.members.length);
  const whole = framed.find((f) => f.members.length === c.links.length && c.links.length > 1);
  const links: Net[] = c.links.map((l) => {
    const own = framed.find((f) => f !== whole && f.members.length === 1 && f.members[0] === l.id);
    const p = l.drop ? { id: l.id, kind: 'voltageSource' as const, u: c.exact[l.id], flipped: true } : { id: l.id, kind: 'resistor' as const, r: c.exact[l.id] };
    return part(p, own && { id: own.id });
  });
  // The load side is drawn from the bottom up: reversed, the chain reads from the top.
  const circuit = loop(part({ id: SOURCE, kind: 'voltageSource', u: c.exactU }, { id: 'source' }), series([...links].reverse(), whole && { id: whole.id }));
  const frames: WorksheetFrame[] = [
    { ...circuit.frames.find((f) => f.id === 'source')!, label: scenario.source },
    ...framed.map((f) => ({ ...circuit.frames.find((laid) => laid.id === f.id)!, label: f.label })),
  ];
  const asked: Localized =
    given === 'current'
      ? { en: `Calculate the voltage across $${unknown.symbol}$ and its resistance.`, de: `Berechnen Sie die Spannung an $${unknown.symbol}$ und seinen Widerstand.` }
      : given === 'voltage'
        ? { en: 'Calculate the current and the supply voltage $U$.', de: 'Berechnen Sie den Strom und die Versorgungsspannung $U$.' }
        : {
            en: `Calculate the total resistance, the current and the voltage across $${measured.symbol}$.`,
            de: `Berechnen Sie den Gesamtwiderstand, den Strom und die Spannung an $${measured.symbol}$.`,
          };

  return {
    id: 'series',
    family: 'B4',
    title: { en: 'Series connection', de: 'Reihenschaltung' },
    intro: INTRO,
    scenario: scenarioText(scenario, c, given, say),
    tasks: [asked],
    circuit: circuit.elements,
    frames,
    frameCards: Object.fromEntries(frames.map((f) => [f.id, f.id === 'lamp' ? 'ohm' : 'series'])),
    caption: CAPTION,
    parts: [],
    further: [],
    cards: [SERIES_CARD, OHM, POWER],
  };
}

export const SERIES: WorksheetGenerator = {
  id: 'series',
  family: 'B4',
  title: { en: 'Series connection', de: 'Reihenschaltung' },
  given: GIVEN,
  make: makeSeries,
};
