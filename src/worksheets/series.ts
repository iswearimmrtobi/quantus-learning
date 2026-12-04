import type { EditorElement } from '@quantus/circuit/model';
import { loop, parallel, part, series, type Net } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, engine, isNice, ohms, resistor, significant, stepped, tex, volts } from '../generate/values';
import type { Localized } from '../texts';
import type { Change, ChoiceOption, Named, Quantity, Station, Variant, Worksheet, WorksheetFrame, WorksheetGenerator } from '../worksheet/model';
import { buildStation, withoutWires } from './building';
import { BLADE_FUSES, componentStation, RESISTOR_WATTS, SUPPLY_AMPS, SUPPLY_WATTS } from './components';
import { OHM, POWER, QUANTITIES, SERIES_CARD } from './cards';
import { askedStation, CAPTION, givenStation, INTRO, ownStation, PLACEHOLDER, type Given } from './common';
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
  /** A7: a change to the chain, given its parts' values as Quantus reads them, and what it asks. */
  tendency(exact: Record<string, string>): Tendency;
  /** A22: what breaks, as the start of a sentence. */
  breaks: Localized;
}

interface Tendency {
  question: Localized;
  changes: Change[];
  quantities: { id: string; symbol: string; part: string; quantity: Quantity }[];
  hints: Station['hints'];
  solution: Localized;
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
    tendency: () => ({
      question: {
        en: 'The lamp $R_2$ shorts inside and now conducts like a wire. Does each quantity rise, fall or stay?',
        de: 'Das Lämpchen $R_2$ schließt innen kurz und leitet jetzt wie ein Draht. Steigt, sinkt oder bleibt jede Größe?',
      },
      changes: [{ part: 'R2', set: { r: '0\\Omega' } }],
      quantities: [
        { id: 'I', symbol: 'I', part: 'R1', quantity: 'current' },
        { id: 'U1', symbol: 'U_1', part: 'R1', quantity: 'voltage' },
        { id: 'P1', symbol: 'P_1', part: 'R1', quantity: 'power' },
      ],
      hints: [
        { text: { en: 'What happens to the total resistance?', de: 'Was passiert mit dem Gesamtwiderstand?' } },
        { text: { en: 'One lamp less resists: the total falls, and more current flows.', de: 'Ein Lämpchen weniger hemmt: Der Gesamtwiderstand sinkt, und mehr Strom fließt.' }, card: 'series' },
        { text: { en: 'The other lamps share the whole voltage: each has more across it, $U_1 = R_1 \\cdot I$.', de: 'Die übrigen Lämpchen teilen sich die ganze Spannung: An jedem liegt mehr, $U_1 = R_1 \\cdot I$.' } },
      ],
      solution: {
        en: 'All rise: less total resistance, more current, so more voltage and power at each remaining lamp.',
        de: 'Alle steigen: weniger Gesamtwiderstand, mehr Strom, also mehr Spannung und Leistung an jedem übrigen Lämpchen.',
      },
    }),
    breaks: { en: 'One lamp burns out', de: 'Ein Lämpchen brennt durch' },
  },
  {
    id: 'led',
    setting: {
      en: 'An LED on a supply needs a series resistor $R_v$; a fixed voltage $U_F$ drops across the LED itself.',
      de: 'Eine LED an einem Netzteil braucht einen Vorwiderstand $R_v$; an der LED selbst fällt eine feste Spannung $U_F$ ab.',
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
    tendency: (exact) => ({
      question: {
        en: 'The series resistor $R_v$ is swapped for one twice as large. Does each quantity rise, fall or stay?',
        de: 'Der Vorwiderstand $R_v$ wird gegen einen doppelt so großen getauscht. Steigt, sinkt oder bleibt jede Größe?',
      },
      changes: [{ part: 'Rv', set: { r: `2\\cdot ${exact.Rv}` } }],
      quantities: [
        { id: 'I', symbol: 'I', part: 'Rv', quantity: 'current' },
        { id: 'UF', symbol: 'U_F', part: 'LED', quantity: 'voltage' },
        { id: 'Uv', symbol: 'U_v', part: 'Rv', quantity: 'voltage' },
      ],
      hints: [
        { text: { en: 'Which voltage stays fixed whatever the current?', de: 'Welche Spannung bleibt bei jedem Strom gleich?' } },
        { text: { en: '$U_F$ drops across the LED; so $R_v$ always has $U - U_F$ across it.', de: 'An der LED fällt $U_F$ ab; also liegt an $R_v$ immer $U - U_F$.' }, card: 'series' },
        { text: { en: '$I = \\frac{U - U_F}{R_v}$: twice $R_v$, half the current.', de: '$I = \\frac{U - U_F}{R_v}$: doppeltes $R_v$, halber Strom.' } },
      ],
      solution: {
        en: '$U_F$ and $U_v = U - U_F$ stay; the current halves, and the LED gets dimmer.',
        de: '$U_F$ und $U_v = U - U_F$ bleiben; der Strom halbiert sich, und die LED wird dunkler.',
      },
    }),
    breaks: { en: 'The LED breaks', de: 'Die LED geht kaputt' },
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
    tendency: () => ({
      question: {
        en: 'For the high stage, a switch bridges $R_2$. Does each quantity rise, fall or stay?',
        de: 'Für die große Stufe überbrückt ein Schalter $R_2$. Steigt, sinkt oder bleibt jede Größe?',
      },
      changes: [{ part: 'R2', set: { r: '0\\Omega' } }],
      quantities: [
        { id: 'I', symbol: 'I', part: 'R1', quantity: 'current' },
        { id: 'U1', symbol: 'U_1', part: 'R1', quantity: 'voltage' },
        { id: 'P1', symbol: 'P_1', part: 'R1', quantity: 'power' },
      ],
      hints: [
        { text: { en: 'What is left for the current to pass through?', de: 'Was muss der Strom jetzt noch durchfließen?' } },
        { text: { en: 'Only $R_1$: less resistance, more current.', de: 'Nur $R_1$: weniger Widerstand, mehr Strom.' }, card: 'series' },
        { text: { en: '$R_1$ now has the whole voltage across it: $P_1 = \\frac{U^2}{R_1}$.', de: 'An $R_1$ liegt jetzt die ganze Spannung: $P_1 = \\frac{U^2}{R_1}$.' }, card: 'power' },
      ],
      solution: {
        en: 'All rise: only $R_1$ is left, with the whole voltage across it; the seat gets warmer.',
        de: 'Alle steigen: Nur $R_1$ bleibt, mit der ganzen Spannung; der Sitz wird wärmer.',
      },
    }),
    breaks: { en: 'The heating element $R_1$ breaks', de: 'Das Heizelement $R_1$ brennt durch' },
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
    tendency: (exact) => ({
      question: {
        en: 'The cable is swapped for one with twice the cross-section: $R_K$ halves. Does each quantity rise, fall or stay?',
        de: 'Das Kabel wird gegen eines mit doppeltem Querschnitt getauscht: $R_K$ halbiert sich. Steigt, sinkt oder bleibt jede Größe?',
      },
      changes: [{ part: 'RK', set: { r: `0.5\\cdot ${exact.RK}` } }],
      quantities: [
        { id: 'I', symbol: 'I', part: 'RL', quantity: 'current' },
        { id: 'UL', symbol: 'U_L', part: 'RL', quantity: 'voltage' },
        { id: 'UK', symbol: 'U_K', part: 'RK', quantity: 'voltage' },
      ],
      hints: [
        { text: { en: 'What does a smaller $R_K$ do to the total resistance?', de: 'Was macht ein kleineres $R_K$ mit dem Gesamtwiderstand?' } },
        { text: { en: 'The total falls a little: a little more current flows.', de: 'Der Gesamtwiderstand sinkt etwas: Es fließt etwas mehr Strom.' }, card: 'series' },
        {
          text: {
            en: '$U_K = R_K \\cdot I$ drops across the cable: half the resistance at barely more current. The rest is across the lamp.',
            de: 'Über dem Kabel fällt $U_K = R_K \\cdot I$ ab: halber Widerstand bei kaum mehr Strom. An der Lampe liegt der Rest.',
          },
        },
      ],
      solution: {
        en: 'The current and the lamp’s voltage rise; the voltage drop across the cable falls.',
        de: 'Der Strom und die Spannung an der Lampe steigen; der Spannungsabfall über dem Kabel sinkt.',
      },
    }),
    breaks: { en: 'One wire of the cable breaks', de: 'Eine Ader des Kabels bricht' },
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
export function drawChain(random: Random, scenario: Scenario, given: string): Chain & { exact: Record<string, string>; exactU: string } {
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

/** A link's voltage as a symbol: `U_1` for `R_1`, `U_F` for the LED's drop. */
const voltageOf = (link: Link) => (link.drop ? link.symbol : link.symbol.replace(/^R/, 'U'));

/** A5: the supply (or the voltage measured), the current where given, and each part the text names. */
function givenOf(scenario: Scenario, c: Chain, given: string, say: Say): Given[] {
  const value = (key: 'u' | 'i' | 'um') => say((v) => v[key], (v) => v[key]);
  const measured = c.links.find((l) => l.id === scenario.measured)!;
  const shown = c.links.filter((l) => given !== 'current' || !scenario.unknown.includes(l.id));
  // Where every part is unknown (the lamps of a chain), the text gives none of them.
  const parts: Given[] = knownList(c, scenario, given, 'en')
    ? shown.map((l) => ({
        id: l.id,
        symbol: l.symbol,
        value: { en: tex(l.drop ? volts(l.value) : ohms(l.value), 'en'), de: tex(l.drop ? volts(l.value) : ohms(l.value), 'de') },
      }))
    : [];
  return [
    ...(given === 'voltage' ? [{ id: `U${measured.id}`, symbol: voltageOf(measured), value: value('um') }] : [{ id: 'U', symbol: 'U', value: value('u') }]),
    ...(given === 'current' ? [{ id: 'I', symbol: 'I', value: value('i') }] : []),
    ...parts,
  ];
}

/** A28: what the task asks, as the variant has it. */
function askedOf(given: string, measured: Link, unknown: Link): Named[] {
  if (given === 'current') return [{ id: `U${unknown.id}`, symbol: voltageOf(unknown) }, { id: unknown.id, symbol: unknown.symbol }];
  if (given === 'voltage') return [{ id: 'I', symbol: 'I' }, { id: 'U', symbol: 'U' }];
  return [{ id: 'Rges', symbol: 'R_{\\mathrm{ges}}', names: ['R_{\\mathrm{ges}}', 'R_g'] }, { id: 'I', symbol: 'I' }, { id: `U${measured.id}`, symbol: voltageOf(measured) }];
}

/** The value stations of part b), as the variant asks. */
function calculations(scenario: Scenario, c: Chain & { exact: Record<string, string> }, given: string): Station[] {
  const resistors = c.links.filter((l) => !l.drop);
  const drops = c.links.filter((l) => l.drop);
  const measured = c.links.find((l) => l.id === scenario.measured)!;
  const unknown = c.links.find((l) => scenario.unknown.includes(l.id))!;
  const sum = resistors.map((l) => l.symbol).join(' + ');
  const both = (text: string): Localized => ({ en: text, de: text });
  const subscript = (l: Link) => l.symbol.replace(/^R_/, '');
  const value = (id: string, title: Localized, question: Localized, part: string, quantity: Quantity, after: string[], hints: Station['hints'], cards: string[]): Station => ({
    id,
    kind: 'A10',
    title,
    question,
    check: { type: 'value', part, quantity },
    placeholder: PLACEHOLDER[quantity],
    after,
    cards,
    hints,
    solution: hints[2].text,
  });
  const current = (after: string[]): Station =>
    value(
      'current',
      { en: 'Current $I$', de: 'Strom $I$' },
      { en: 'What current flows through the series circuit?', de: 'Welcher Strom fließt durch die Reihenschaltung?' },
      measured.id,
      'current',
      after,
      given === 'voltage'
        ? [
            { text: { en: `You know the voltage across $${measured.symbol}$ and its resistance.`, de: `Du kennst die Spannung an $${measured.symbol}$ und seinen Widerstand.` } },
            { text: { en: 'In series that is the current through every part.', de: 'In Reihe ist das der Strom durch jedes Bauteil.' }, card: 'series' },
            { text: both(`$I = \\frac{U_{${subscript(measured)}}}{${measured.symbol}}$`), card: 'ohm' },
          ]
        : [
            { text: { en: 'One current flows through every part. What drives it, and what holds it back?', de: 'Ein Strom fließt durch jedes Bauteil. Was treibt ihn, was hemmt ihn?' } },
            drops.length
              ? { text: { en: '$U_F$ of the supply drops across the LED; the rest is across $R_v$.', de: 'An der LED fällt $U_F$ der Versorgung ab; an $R_v$ liegt der Rest.' }, card: 'series' }
              : { text: { en: 'The total resistance stands against the supply voltage.', de: 'Der Gesamtwiderstand steht der Versorgungsspannung gegenüber.' }, card: 'series' },
            { text: both(drops.length ? `$I = \\frac{U - U_F}{${sum}}$` : `$I = \\frac{U}{${sum}}$`), card: 'ohm' },
          ],
      ['series'],
    );

  if (given === 'current') {
    const others = c.links.filter((l) => !scenario.unknown.includes(l.id));
    const rest = others.map((l) => (l.drop ? l.symbol : `${l.symbol} \\cdot I`)).join(' - ');
    const count = c.links.filter((l) => scenario.unknown.includes(l.id)).length;
    const voltage = `U_{${subscript(unknown)}}`;
    return [
      value(
        'voltage',
        { en: `Voltage across $${unknown.symbol}$`, de: `Spannung an $${unknown.symbol}$` },
        { en: `What voltage is across $${unknown.symbol}$?`, de: `Welche Spannung liegt an $${unknown.symbol}$?` },
        unknown.id,
        'voltage',
        [],
        [
          { text: { en: 'How much of the supply voltage drops across the other parts?', de: 'Wie viel der Versorgungsspannung fällt an den anderen Bauteilen ab?' } },
          { text: { en: 'In series the voltages add up to $U$.', de: 'In Reihe ergeben die Spannungen zusammen $U$.' }, card: 'series' },
          { text: both(others.length ? `$${voltage} = U - ${rest}$` : `$${voltage} = \\frac{U}{${count}}$`) },
        ],
        ['series'],
      ),
      value(
        'resistance',
        { en: `Resistance $${unknown.symbol}$`, de: `Widerstand $${unknown.symbol}$` },
        { en: `What resistance does $${unknown.symbol}$ have?`, de: `Welchen Widerstand hat $${unknown.symbol}$?` },
        unknown.id,
        'resistance',
        ['voltage'],
        [
          { text: { en: 'You know the voltage across it and the current through it.', de: 'Du kennst die Spannung daran und den Strom hindurch.' } },
          { text: { en: "Ohm's law at that part.", de: 'Das ohmsche Gesetz an diesem Bauteil.' }, card: 'ohm' },
          { text: both(`$${unknown.symbol} = \\frac{${voltage}}{I}$`) },
        ],
        ['ohm'],
      ),
    ];
  }
  if (given === 'voltage')
    return [
      current([]),
      value(
        'supply',
        { en: 'Supply voltage $U$', de: 'Versorgungsspannung $U$' },
        { en: 'What voltage does the supply deliver?', de: 'Welche Spannung liefert die Versorgung?' },
        SOURCE,
        'voltage',
        ['current'],
        [
          { text: { en: 'How much voltage drops across all the parts together?', de: 'Wie viel Spannung fällt an allen Bauteilen zusammen ab?' } },
          { text: { en: 'In series the voltages add up to the supply voltage.', de: 'In Reihe ergeben die Spannungen zusammen die Versorgungsspannung.' }, card: 'series' },
          { text: both(`$U = I \\cdot (${sum})${drops.length ? ' + U_F' : ''}$`) },
        ],
        ['series'],
      ),
    ];
  const total: Station[] = drops.length
    ? []
    : [
        {
          id: 'total',
          kind: 'A10',
          title: { en: 'Total resistance $R_{\\mathrm{ges}}$', de: 'Gesamtwiderstand $R_{\\mathrm{ges}}$' },
          question: { en: 'What resistance does the supply see?', de: 'Welchen Widerstand sieht die Versorgung?' },
          check: { type: 'value', expected: resistors.map((l) => `(${c.exact[l.id]})`).join(' + ') },
          placeholder: PLACEHOLDER.resistance,
          cards: ['series'],
          hints: [
            { text: { en: 'How do resistances in series combine?', de: 'Wie fassen sich Widerstände in Reihe zusammen?' }, card: 'series' },
            { text: { en: 'They add up.', de: 'Sie addieren sich.' } },
            { text: both(`$R_{\\mathrm{ges}} = ${sum}$`) },
          ],
          solution: both(`$R_{\\mathrm{ges}} = ${sum}$`),
        },
      ];
  return [
    ...total,
    current(total.length ? ['total'] : []),
    value(
      'voltage',
      { en: `Voltage across $${measured.symbol}$`, de: `Spannung an $${measured.symbol}$` },
      { en: `What voltage is across $${measured.symbol}$?`, de: `Welche Spannung liegt an $${measured.symbol}$?` },
      measured.id,
      'voltage',
      ['current'],
      [
        { text: { en: 'You know the current through it and its resistance.', de: 'Du kennst den Strom hindurch und seinen Widerstand.' } },
        { text: { en: "Ohm's law at that part.", de: 'Das ohmsche Gesetz an diesem Bauteil.' }, card: 'ohm' },
        { text: both(`$U_{${subscript(measured)}} = ${measured.symbol} \\cdot I$`) },
      ],
      ['ohm'],
    ),
  ];
}

/** A22: a part breaks and opens the loop. */
function breakStation(random: Random, scenario: Scenario): Station {
  return {
    id: 'break',
    kind: 'A22',
    title: { en: 'A break', de: 'Eine Unterbrechung' },
    question: { en: `${scenario.breaks.en}. What happens?`, de: `${scenario.breaks.de}. Was passiert?` },
    check: {
      type: 'choice',
      options: random.shuffle([
        { id: 'off', text: { en: 'No current flows anywhere: everything goes off.', de: 'Nirgends fließt mehr Strom: Alles geht aus.' }, right: true },
        {
          id: 'others-more',
          text: { en: 'The other parts get its share of the voltage and work harder.', de: 'Die anderen Bauteile bekommen seinen Teil der Spannung und arbeiten stärker.' },
          why: { en: 'That would need a current; in an open loop none flows.', de: 'Dafür bräuchte es einen Strom; in einem offenen Kreis fließt keiner.' },
        },
        {
          id: 'only-it',
          text: { en: 'Only that part stops; the rest carries on.', de: 'Nur dieses Bauteil fällt aus; der Rest läuft weiter.' },
          why: { en: 'In series there is only one path; with a gap in it, the whole loop stops.', de: 'In Reihe gibt es nur einen Weg; mit einer Lücke darin steht der ganze Kreis.' },
        },
        {
          id: 'more-current',
          text: { en: 'The current rises, as there is less to hold it back.', de: 'Der Strom steigt, weil ihn weniger hemmt.' },
          why: { en: 'A break is not less resistance but an endless one: the current falls to zero.', de: 'Eine Unterbrechung ist nicht weniger Widerstand, sondern ein unendlicher: Der Strom fällt auf null.' },
        },
      ]),
    },
    cards: ['series'],
    hints: [
      { text: { en: 'How many paths does the current have in series?', de: 'Wie viele Wege hat der Strom in einer Reihe?' } },
      { text: { en: 'Just one, through every part in turn.', de: 'Nur einen, durch jedes Bauteil nacheinander.' }, card: 'series' },
      { text: { en: 'A gap anywhere in that one path stops the current everywhere.', de: 'Eine Lücke irgendwo auf diesem einen Weg stoppt den Strom überall.' } },
    ],
    solution: { en: 'The loop is open: no current flows, and every part goes off.', de: 'Der Kreis ist offen: Es fließt kein Strom, und alle Bauteile gehen aus.' },
  };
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
  const tendency = scenario.tendency(c.exact);
  const asked: Localized =
    given === 'current'
      ? { en: `Calculate the voltage across $${unknown.symbol}$ and its resistance.`, de: `Berechnen Sie die Spannung an $${unknown.symbol}$ und seinen Widerstand.` }
      : given === 'voltage'
        ? { en: 'Calculate the current and the supply voltage $U$.', de: 'Berechnen Sie den Strom und die Versorgungsspannung $U$.' }
        : {
            en: `Calculate the total resistance, the current and the voltage across $${measured.symbol}$.`,
            de: `Berechnen Sie den Gesamtwiderstand, den Strom und die Spannung an $${measured.symbol}$.`,
          };

  const sheet: Worksheet = {
    id: 'series',
    family: 'B4',
    title: { en: 'Series connection', de: 'Reihenschaltung' },
    intro: INTRO,
    scenario: scenarioText(scenario, c, given, say),
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      // What the meter's reading leaves to work out: the unknown resistors, or the supply.
      ...(given === 'current' ? { open: [...scenario.unknown].filter((id) => ids.has(id)) } : given === 'voltage' ? { open: [SOURCE] } : {}),
      frames,
      frameCards: Object.fromEntries(frames.map((f) => [f.id, f.id === 'lamp' ? 'ohm' : 'series'])),
      caption: CAPTION,
    },
    parts: [
      {
        title: { en: 'a) Calculation', de: 'a) Berechnung' },
        task: asked,
        stations: [givenStation(givenOf(scenario, c, given, say)), askedStation(askedOf(given, measured, unknown)), ...calculations(scenario, c, given), ownStation([])],
      },
      {
        title: { en: 'b) A change', de: 'b) Eine Änderung' },
        stations: [
          {
            id: 'tendency',
            kind: 'A7',
            title: { en: 'What changes?', de: 'Was ändert sich?' },
            question: tendency.question,
            check: { type: 'tendency', changes: tendency.changes, quantities: random.shuffle(tendency.quantities) },
            cards: ['series'],
            caption: { en: 'Think through what the change does to the series circuit, starting from the supply.', de: 'Überlege, was die Änderung mit der Reihenschaltung macht, von der Versorgung aus.' },
            hints: tendency.hints,
            solution: tendency.solution,
          },
        ],
      },
    ],
    further: [breakStation(random, scenario)],
    cards: [SERIES_CARD, OHM, POWER, QUANTITIES],
  };
  // Drawn after the rest, so that a seed gives the stations above as it did before these came.
  const building = buildingFor(random, scenario, c, links, circuit.elements, say);
  sheet.parts.push({
    title: { en: 'c) Working with the circuit', de: 'c) Mit der Schaltung arbeiten' },
    stations: [...(building ? [building] : []), componentFor(scenario, c)],
  });
  return sheet;
}

/**
 * A15: the chain built again with its missing part, so that the current is right; where the task
 * leaves one part open. Not for the fairy lights, whose lamps are all alike.
 */
function buildingFor(random: Random, scenario: Scenario, c: ReturnType<typeof drawChain>, links: Net[], elements: EditorElement[], say: Say): Station | null {
  if (scenario.id === 'lights') return null;
  const missing = scenario.unknown[0];
  const link = c.links.find((l) => l.id === missing)!;
  const index = c.links.indexOf(link);
  const supply = part({ id: SOURCE, kind: 'voltageSource', u: c.exactU });
  const others = links.filter((_, k) => k !== index).reverse();
  const options: ChoiceOption[] = [
    { id: 'series', text: { en: `$${link.symbol}$ in series with the rest`, de: `$${link.symbol}$ in Reihe mit dem Rest` }, picture: elements, right: true },
    {
      id: 'parallel',
      text: { en: `$${link.symbol}$ in parallel with the rest`, de: `$${link.symbol}$ parallel zum Rest` },
      picture: loop(supply, parallel([series(others), links[index]])).elements,
      why: {
        en: `In parallel, $${link.symbol}$ does not hold back the current through the rest: each branch has the full supply voltage across it.`,
        de: `Parallel hemmt $${link.symbol}$ den Strom durch den Rest nicht: An jedem Zweig liegt die volle Versorgungsspannung.`,
      },
    },
    {
      id: 'without',
      text: { en: `Without $${link.symbol}$`, de: `Ohne $${link.symbol}$` },
      picture: loop(supply, others.length > 1 ? series(others) : others[0]).elements,
      why: { en: `Without $${link.symbol}$ the current is larger than asked.`, de: `Ohne $${link.symbol}$ ist der Strom größer als verlangt.` },
    },
  ];
  const current = say(
    (v) => `The current is $I = ${v.i}$, to within 2 %.`,
    (v) => `Es fließen $I = ${v.i}$, auf 2 % genau.`,
  );
  return buildStation({
    id: 'build',
    title: { en: `Build it with $${link.symbol}$`, de: `Mit $${link.symbol}$ aufbauen` },
    question: {
      en: `The supply and the other parts are there. Add $${link.symbol}$ with the value it needs, and wire up the series circuit.`,
      de: `Die Versorgung und die anderen Bauteile sind da. Ergänze $${link.symbol}$ mit dem nötigen Wert, und verdrahte die Reihenschaltung.`,
    },
    start: withoutWires(elements).filter((e) => e.id !== missing),
    palette: ['resistor', 'wire'],
    requirements: [{ part: SOURCE, quantity: 'current', min: engine(amperes(significant(c.i * 0.98, 12))), max: engine(amperes(significant(c.i * 1.02, 12))), text: current }],
    example: elements,
    cards: ['series'],
    hints: [
      { text: { en: 'What voltage is left for the missing part?', de: 'Welche Spannung bleibt für das fehlende Bauteil?' } },
      { text: { en: 'In series all parts carry the same current; the voltages add up to $U$.', de: 'In Reihe führen alle Bauteile denselben Strom; die Spannungen ergeben zusammen $U$.' }, card: 'series' },
      { text: { en: `$${link.symbol} = \\frac{U_{${link.symbol.slice(2)}}}{I}$, then draw it in series with the others.`, de: `$${link.symbol} = \\frac{U_{${link.symbol.slice(2)}}}{I}$, dann in Reihe mit den anderen zeichnen.` } },
    ],
    solution: { en: `$${link.symbol}$ in series with the rest, with the value the task gives or works out.`, de: `$${link.symbol}$ in Reihe mit dem Rest, mit dem Wert, den die Aufgabe nennt oder ergibt.` },
    choose: {
      question: { en: `Which circuit gives the current $I$ with $${link.symbol}$?`, de: `Welche Schaltung ergibt mit $${link.symbol}$ den Strom $I$?` },
      options: random.shuffle(options),
    },
  });
}

/** A21: what the chain needs bought: a supply, a fuse or a resistor's power rating. */
function componentFor(scenario: Scenario, c: ReturnType<typeof drawChain>): Station {
  const better = { en: 'That one would do, but a smaller one does too.', de: 'Der ginge, aber ein kleinerer reicht auch.' };
  switch (scenario.id) {
    case 'led': {
      const led = c.links.find((l) => l.drop)!;
      const power = significant((c.u - led.value) * c.i, 12);
      return componentStation({
        id: 'rating',
        title: { en: 'Power rating of $R_v$', de: 'Belastbarkeit von $R_v$' },
        question: {
          en: 'A resistor is sold by the power it can dissipate. Which rating is the smallest that is at least twice what $R_v$ dissipates, so it stays cool?',
          de: 'Einen Widerstand kauft man nach der Leistung, die er verträgt. Welche Belastbarkeit ist die kleinste, die mindestens doppelt so groß ist wie die Leistung an $R_v$, damit er kühl bleibt?',
        },
        ratings: RESISTOR_WATTS,
        need: 2 * power,
        unit: 'W',
        why: { low: { en: 'Less than twice the power $R_v$ dissipates: it would get too hot.', de: 'Weniger als das Doppelte der Leistung an $R_v$: Er würde zu heiß.' }, high: better, best: better },
        cards: ['power'],
        hints: [
          { text: { en: 'What power does $R_v$ dissipate?', de: 'Welche Leistung wird in $R_v$ umgesetzt?' } },
          { text: { en: '$P_v = U_v \\cdot I$, with $U_v = U - U_F$.', de: '$P_v = U_v \\cdot I$, mit $U_v = U - U_F$.' }, card: 'power' },
          { text: { en: 'Double it, and take the next rating up.', de: 'Verdopple sie, und nimm die nächstgrößere Belastbarkeit.' } },
        ],
        solution: { en: 'The smallest rating of at least $2 \\cdot (U - U_F) \\cdot I$.', de: 'Die kleinste Belastbarkeit von mindestens $2 \\cdot (U - U_F) \\cdot I$.' },
      });
    }
    case 'heater':
      return componentStation({
        id: 'rating',
        title: { en: 'The fuse of the seat heater', de: 'Die Sicherung der Sitzheizung' },
        question: {
          en: 'The heater gets its own blade fuse. It must hold on either stage. Which is the smallest that does?',
          de: 'Die Heizung bekommt eine eigene Flachsicherung. Sie muss auf beiden Stufen halten. Welche ist die kleinste, die das tut?',
        },
        ratings: BLADE_FUSES,
        // The high stage, with $R_2$ bridged, draws the most.
        need: significant(c.u / c.links.find((l) => l.id === 'R1')!.value, 12),
        unit: 'A',
        why: { low: { en: 'On the high stage the heater draws more: this fuse would blow.', de: 'Auf der großen Stufe zieht die Heizung mehr: Diese Sicherung würde durchbrennen.' }, high: better, best: better },
        cards: ['series'],
        hints: [
          { text: { en: 'On which stage does the most current flow through the fuse?', de: 'Auf welcher Stufe fließt der größte Strom durch die Sicherung?' } },
          { text: { en: 'On the high stage $R_2$ is bridged: only $R_1$ is left, so $I = \\frac{U}{R_1}$.', de: 'Auf der großen Stufe ist $R_2$ überbrückt: Nur $R_1$ bleibt, also $I = \\frac{U}{R_1}$.' }, card: 'series' },
          { text: { en: 'Take the smallest fuse rated for at least that current.', de: 'Nimm die kleinste Sicherung, deren Nennstrom mindestens so groß ist.' } },
        ],
        solution: { en: 'The smallest blade fuse rated for at least the high stage’s $I = \\frac{U}{R_1}$.', de: 'Die kleinste Flachsicherung mit einem Nennstrom von mindestens $I = \\frac{U}{R_1}$ der großen Stufe.' },
      });
    case 'cable':
      return componentStation({
        id: 'rating',
        title: { en: 'The power supply', de: 'Das Netzteil' },
        question: {
          en: 'The supply is sold by the power it can give. Which is the smallest that feeds the lamp and the cable?',
          de: 'Ein Netzteil kauft man nach der Leistung, die es abgeben kann. Welches ist das kleinste, das Lampe und Kabel versorgt?',
        },
        ratings: SUPPLY_WATTS,
        need: significant(c.u * c.i, 12),
        unit: 'W',
        why: { low: { en: 'Lamp and cable draw more power than it delivers.', de: 'Lampe und Kabel nehmen mehr Leistung auf, als es abgibt.' }, high: better, best: better },
        cards: ['power'],
        hints: [
          { text: { en: 'What power does the supply deliver?', de: 'Welche Leistung gibt das Netzteil ab?' } },
          { text: { en: 'Its voltage times the current it drives.', de: 'Seine Spannung mal den Strom, den es treibt.' }, card: 'power' },
          { text: { en: '$P = U \\cdot I$; take the smallest supply of at least that.', de: '$P = U \\cdot I$; nimm das kleinste Netzteil mit mindestens so viel.' } },
        ],
        solution: { en: 'The smallest supply of at least $P = U \\cdot I$.', de: 'Das kleinste Netzteil mit mindestens $P = U \\cdot I$.' },
      });
    default:
      return componentStation({
        id: 'rating',
        title: { en: 'The power supply', de: 'Das Netzteil' },
        question: {
          en: 'A plug-in supply is sold by the current it can give. Which is the smallest that feeds the chain?',
          de: 'Ein Steckernetzteil kauft man nach dem Strom, den es liefern kann. Welches ist das kleinste, das die Kette versorgt?',
        },
        ratings: SUPPLY_AMPS,
        need: c.i,
        unit: 'A',
        why: { low: { en: 'The chain draws more current than it gives.', de: 'Die Kette zieht mehr Strom, als es liefert.' }, high: better, best: better },
        cards: ['series'],
        hints: [
          { text: { en: 'What current does the chain draw?', de: 'Welchen Strom zieht die Kette?' } },
          { text: { en: 'The supply voltage over the total resistance.', de: 'Die Versorgungsspannung durch den Gesamtwiderstand.' }, card: 'series' },
          { text: { en: 'Take the smallest supply of at least that current.', de: 'Nimm das kleinste Netzteil mit mindestens diesem Strom.' } },
        ],
        solution: { en: 'The smallest supply of at least $I = \\frac{U}{R_{\\mathrm{ges}}}$.', de: 'Das kleinste Netzteil mit mindestens $I = \\frac{U}{R_{\\mathrm{ges}}}$.' },
      });
  }
}

export const SERIES: WorksheetGenerator = {
  id: 'series',
  family: 'B4',
  title: { en: 'Series connection', de: 'Reihenschaltung' },
  summary: { en: 'Parts one after another: one current, the voltages add up.', de: 'Bauteile hintereinander: ein Strom, die Spannungen addieren sich.' },
  given: GIVEN,
  make: makeSeries,
};
