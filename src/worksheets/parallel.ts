import { loop, parallel, part } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, engine, isNice, significant, stepped, tex, volts, watts } from '../generate/values';
import type { Localized } from '../texts';
import type { Named, Station, Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { OHM, PARALLEL_CARD, POWER, QUANTITIES } from './cards';
import { askedStation, CAPTION, givenStation, INTRO, ownStation, PLACEHOLDER, type Given } from './common';
import { BLADE_FUSES, BREAKERS, componentStation } from './components';
import { writer } from './text';

/**
 * B5 Parallel: devices side by side on one supply, each with the full voltage, their currents
 * adding up to what the fuse sees. Kitchen sockets, car lights, the lamps of a house, a workbench.
 * The task gives every device's power from its rating plate, or the total current measured and
 * every device but one.
 */

interface Device {
  name: Localized;
  /** Power from the rating plate, watts. */
  p: number;
}

export interface Scenario {
  id: string;
  setting: Localized;
  source: Localized;
  /** The frame around all the devices. */
  loads: Localized;
  u: number;
  /** The fuse's rating, amperes. */
  fuse: number;
  devices: Device[];
}

const device = (en: string, de: string, p: number): Device => ({ name: { en, de }, p });

export const SCENARIOS: Scenario[] = [
  {
    id: 'kitchen',
    setting: { en: 'In a kitchen several devices run on the same circuit of sockets.', de: 'In einer Küche laufen mehrere Geräte am selben Steckdosenkreis.' },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Sockets', de: 'Steckdosen' },
    u: 230,
    fuse: 16,
    devices: [
      device('kettle', 'Wasserkocher', 2000),
      device('toaster', 'Toaster', 800),
      device('coffee machine', 'Kaffeemaschine', 1400),
      device('radio', 'Radio', 20),
      device('fridge', 'Kühlschrank', 150),
      device('mixer', 'Mixer', 500),
    ],
  },
  {
    id: 'car',
    setting: { en: 'In a car the lights hang side by side on the on-board supply.', de: 'Im Auto hängen die Lampen nebeneinander am Bordnetz.' },
    source: { en: 'Car supply', de: 'Bordnetz' },
    loads: { en: 'Lights', de: 'Beleuchtung' },
    u: 12,
    fuse: 15,
    devices: [
      device('left headlight', 'Scheinwerfer links', 55),
      device('right headlight', 'Scheinwerfer rechts', 55),
      device('left tail light', 'Rücklicht links', 5),
      device('right tail light', 'Rücklicht rechts', 5),
      device('fog light', 'Nebelscheinwerfer', 55),
      device('number plate light', 'Kennzeichenleuchte', 5),
    ],
  },
  {
    id: 'house',
    setting: { en: 'The lamps of a flat hang on one lighting circuit.', de: 'Die Lampen einer Wohnung hängen an einem Lichtstromkreis.' },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Lamps', de: 'Lampen' },
    u: 230,
    fuse: 10,
    devices: [
      device('ceiling lamp', 'Deckenlampe', 100),
      device('reading lamp', 'Leselampe', 40),
      device('hall lamp', 'Flurlampe', 60),
      device('bathroom lamp', 'Badlampe', 75),
      device('LED strip', 'LED-Streifen', 20),
    ],
  },
  {
    id: 'workbench',
    setting: { en: 'At a workbench several tools are plugged into one socket strip.', de: 'An einer Werkbank stecken mehrere Werkzeuge in einer Steckdosenleiste.' },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Socket strip', de: 'Steckdosenleiste' },
    u: 230,
    fuse: 16,
    devices: [
      device('drill', 'Bohrmaschine', 700),
      device('angle grinder', 'Winkelschleifer', 1200),
      device('work lamp', 'Arbeitsleuchte', 60),
      device('vacuum cleaner', 'Staubsauger', 1000),
      device('soldering iron', 'Lötkolben', 60),
    ],
  },
  {
    id: 'motorhome',
    setting: { en: 'In a motorhome the devices on board hang side by side on the leisure battery.', de: 'In einem Wohnmobil hängen die Geräte an Bord nebeneinander an der Bordbatterie.' },
    source: { en: 'Leisure battery', de: 'Bordbatterie' },
    loads: { en: 'On board', de: 'Bordnetz' },
    u: 12,
    fuse: 15,
    devices: [
      device('fridge', 'Kühlschrank', 60),
      device('water pump', 'Wasserpumpe', 50),
      device('interior lights', 'Innenbeleuchtung', 25),
      device('heating fan', 'Heizungsgebläse', 35),
      device('television', 'Fernseher', 45),
      device('phone charger', 'Handy-Ladegerät', 15),
    ],
  },
];

/** What the task gives: every device's power, or the total current and every device but the last. */
export const GIVEN: Variant[] = [
  { id: 'powers', label: { en: 'Every device’s power', de: 'Die Leistung jedes Geräts' } },
  { id: 'total', label: { en: 'Total current, all devices but one', de: 'Gesamtstrom, alle Geräte bis auf eins' } },
];

/** The id of the supply. */
export const SOURCE = 'U';

/** The devices on the supply, R1, R2, …: their names and powers; the total current. */
export interface Drawn {
  devices: (Device & { id: string; symbol: string })[];
  /** The total current, amperes. */
  i: number;
}

/**
 * Draws two to four devices. With the total current given, the last device is unknown: its power
 * is what is left of the total, which a meter shows to a tenth of an ampere. The fuse is clearly
 * held or clearly overloaded, never on the edge.
 */
export function drawDevices(random: Random, scenario: Scenario, given: string): Drawn {
  return drawUntil(
    () => {
      const chosen = random.shuffle(scenario.devices).slice(0, random.int(2, Math.min(4, scenario.devices.length)));
      let devices = chosen.map((d, k) => ({ ...d, id: `R${k + 1}`, symbol: `R_${k + 1}` }));
      let i = significant(devices.reduce((s, d) => s + d.p, 0) / scenario.u, 12);
      if (given === 'total') {
        i = stepped(random, Math.ceil(i * 10) / 10, Math.ceil(i * 10) / 10 + 2, 0.1);
        const known = devices.slice(0, -1).reduce((s, d) => s + d.p, 0);
        devices = devices.map((d, k) =>
          k === devices.length - 1 ? { ...d, name: { en: 'unknown device', de: 'unbekanntes Gerät' }, p: significant(i * scenario.u - known, 12) } : d,
        );
      }
      return { devices, i };
    },
    (d) => d.devices.every((x) => x.p > 0) && Math.abs(d.i - scenario.fuse) > 0.1 * scenario.fuse && (given !== 'total' || isNice(d.i, 3)),
  );
}

/** "kettle ($R_1$, 2000 W)", for the text. */
const named = (d: Drawn['devices'][number], language: 'en' | 'de', withPower: boolean) =>
  `${d.name[language]} ($${d.symbol}$${withPower ? `, $${tex(watts(d.p), language)}$` : ''})`;

function scenarioText(scenario: Scenario, drawn: Drawn, given: string): Localized {
  const say = writer({ u: volts(scenario.u), i: amperes(drawn.i) });
  const list = (language: 'en' | 'de') => {
    const known = given === 'total' ? drawn.devices.slice(0, -1) : drawn.devices;
    return known.map((d) => named(d, language, true)).join(', ');
  };
  if (given === 'total') {
    const last = drawn.devices[drawn.devices.length - 1];
    return say(
      (v) => `${scenario.setting.en} At $U = ${v.u}$ run: ${list('en')}, and an unknown device $${last.symbol}$. A clamp meter on the supply line shows $${v.i}$.`,
      (v) => `${scenario.setting.de} An $U = ${v.u}$ laufen: ${list('de')} und ein unbekanntes Gerät $${last.symbol}$. Eine Stromzange an der Zuleitung zeigt $${v.i}$.`,
    );
  }
  return say(
    (v) => `${scenario.setting.en} At $U = ${v.u}$ run: ${list('en')}.`,
    (v) => `${scenario.setting.de} An $U = ${v.u}$ laufen: ${list('de')}.`,
  );
}

/** The index of a device: `1` of `R_1`. */
const index = (d: Drawn['devices'][number]) => d.symbol.slice(2);

/** A5: the supply, each known device's power, and the total current where a clamp meter shows it. */
function givenOf(scenario: Scenario, drawn: Drawn, given: string): Given[] {
  const both = (f: (language: 'en' | 'de') => string): Localized => ({ en: f('en'), de: f('de') });
  const known = given === 'total' ? drawn.devices.slice(0, -1) : drawn.devices;
  return [
    { id: 'U', symbol: 'U', value: both((language) => tex(volts(scenario.u), language)) },
    ...known.map((d) => ({ id: `P${index(d)}`, symbol: `P_${index(d)}`, value: both((language) => tex(watts(d.p), language)) })),
    ...(given === 'total' ? [{ id: 'I', symbol: 'I', names: ['I', 'I_{\\mathrm{ges}}'], value: both((language) => tex(amperes(drawn.i), language)) }] : []),
  ];
}

/** A28: the unknown device's current and power; or each device's current, the total current and resistance. */
function askedOf(drawn: Drawn, given: string): Named[] {
  if (given === 'total') {
    const last = drawn.devices[drawn.devices.length - 1];
    return [
      { id: `I${index(last)}`, symbol: `I_${index(last)}` },
      { id: `P${index(last)}`, symbol: `P_${index(last)}` },
    ];
  }
  return [
    ...drawn.devices.map((d) => ({ id: `I${index(d)}`, symbol: `I_${index(d)}` })),
    { id: 'I', symbol: 'I', names: ['I', 'I_{\\mathrm{ges}}'] },
    { id: 'Rges', symbol: 'R_{\\mathrm{ges}}', names: ['R_{\\mathrm{ges}}', 'R_g'] },
  ];
}

/** The value stations as the variant asks. */
function calculations(scenario: Scenario, drawn: Drawn, given: string): Station[] {
  const both = (text: string): Localized => ({ en: text, de: text });
  const sum = (f: (d: Drawn['devices'][number]) => string, list = drawn.devices) => list.map(f).join(' + ');
  if (given === 'total') {
    const last = drawn.devices[drawn.devices.length - 1];
    const k = last.symbol.slice(2);
    return [
      {
        id: 'unknown-current',
        kind: 'A10',
        title: { en: `Current through $${last.symbol}$`, de: `Strom durch $${last.symbol}$` },
        question: { en: `What current does the unknown device $${last.symbol}$ draw?`, de: `Welchen Strom zieht das unbekannte Gerät $${last.symbol}$?` },
        check: { type: 'value', part: last.id, quantity: 'current' },
        placeholder: PLACEHOLDER.current,
        cards: ['parallel'],
        hints: [
          { text: { en: 'What currents do the known devices draw?', de: 'Welche Ströme ziehen die bekannten Geräte?' }, card: 'power' },
          { text: { en: 'Each draws $I_k = \\frac{P_k}{U}$; together with the unknown one they make the total.', de: 'Jedes zieht $I_k = \\frac{P_k}{U}$; zusammen mit dem unbekannten ergeben sie den Gesamtstrom.' }, card: 'parallel' },
          { text: both(`$I_{${k}} = I - ${sum((d) => `I_{${d.symbol.slice(2)}}`, drawn.devices.slice(0, -1))}$`) },
        ],
        solution: both(`$I_{${k}} = I - ${sum((d) => `\\frac{P_{${d.symbol.slice(2)}}}{U}`, drawn.devices.slice(0, -1))}$`),
      },
      {
        id: 'unknown-power',
        kind: 'A10',
        title: { en: `Power of $${last.symbol}$`, de: `Leistung von $${last.symbol}$` },
        question: { en: 'What power does the unknown device draw?', de: 'Welche Leistung nimmt das unbekannte Gerät auf?' },
        check: { type: 'value', part: last.id, quantity: 'power' },
        placeholder: PLACEHOLDER.power,
        after: ['unknown-current'],
        cards: ['power'],
        hints: [
          { text: { en: 'What voltage is across the unknown device?', de: 'Welche Spannung liegt am unbekannten Gerät?' } },
          { text: { en: 'In parallel, the full supply voltage.', de: 'Parallel liegt an jedem Gerät die volle Versorgungsspannung.' }, card: 'parallel' },
          { text: both(`$P_{${k}} = U \\cdot I_{${k}}$`), card: 'power' },
        ],
        solution: both(`$P_{${k}} = U \\cdot I_{${k}}$`),
      },
    ];
  }
  const first = drawn.devices[0];
  return [
    {
      id: 'branch-current',
      kind: 'A10',
      title: { en: `Current through $${first.symbol}$`, de: `Strom durch $${first.symbol}$` },
      question: { en: `What current does the ${first.name.en} draw?`, de: `Welchen Strom zieht das Gerät „${first.name.de}“?` },
      check: { type: 'value', part: first.id, quantity: 'current' },
      placeholder: PLACEHOLDER.current,
      cards: ['parallel'],
      hints: [
        { text: { en: 'What voltage is across it?', de: 'Welche Spannung liegt an ihm?' } },
        { text: { en: 'In parallel, the full supply voltage; its power is on the rating plate.', de: 'Parallel liegt an jedem Gerät die volle Versorgungsspannung; seine Leistung steht auf dem Typenschild.' }, card: 'parallel' },
        { text: both(`$I_1 = \\frac{P_1}{U}$`), card: 'power' },
      ],
      solution: both(`$I_1 = \\frac{P_1}{U}$`),
    },
    {
      id: 'total-current',
      kind: 'A10',
      title: { en: 'Total current $I$', de: 'Gesamtstrom $I$' },
      question: { en: 'What current flows in the supply line, with every device on?', de: 'Welcher Strom fließt in der Zuleitung, wenn alle Geräte laufen?' },
      check: { type: 'value', part: SOURCE, quantity: 'current' },
      placeholder: PLACEHOLDER.current,
      after: ['branch-current'],
      cards: ['parallel'],
      hints: [
        { text: { en: 'What happens to the branch currents where they meet?', de: 'Was passiert mit den Zweigströmen, wo sie zusammenkommen?' } },
        { text: { en: 'They add up; or add up the powers first.', de: 'Sie addieren sich; oder addiere zuerst die Leistungen.' }, card: 'parallel' },
        { text: both(`$I = ${sum((d) => `I_{${d.symbol.slice(2)}}`)} = \\frac{${sum((d) => `P_{${d.symbol.slice(2)}}`)}}{U}$`) },
      ],
      solution: both(`$I = \\frac{${sum((d) => `P_{${d.symbol.slice(2)}}`)}}{U}$`),
    },
    {
      id: 'total-resistance',
      kind: 'A10',
      title: { en: 'Total resistance $R_{\\mathrm{ges}}$', de: 'Gesamtwiderstand $R_{\\mathrm{ges}}$' },
      question: { en: 'What resistance do all the devices together present to the supply?', de: 'Welchen Widerstand bilden alle Geräte zusammen für die Versorgung?' },
      check: { type: 'value', expected: `\\frac{(${engine(volts(scenario.u))})^2}{${drawn.devices.map((d) => `(${engine(watts(d.p))})`).join(' + ')}}` },
      placeholder: PLACEHOLDER.resistance,
      after: ['total-current'],
      cards: ['parallel'],
      hints: [
        { text: { en: 'You know the supply voltage and the total current.', de: 'Du kennst die Versorgungsspannung und den Gesamtstrom.' } },
        { text: { en: "Ohm's law for the whole: the total resistance is smaller than any branch's.", de: 'Das ohmsche Gesetz fürs Ganze: Der Gesamtwiderstand ist kleiner als der Widerstand jedes Zweigs.' }, card: 'ohm' },
        { text: both('$R_{\\mathrm{ges}} = \\frac{U}{I}$') },
      ],
      solution: both('$R_{\\mathrm{ges}} = \\frac{U}{I}$'),
    },
  ];
}

export function makeParallel(random: Random, given: string): Worksheet {
  const scenario = random.pick(SCENARIOS);
  return parallelSheet(random, given, scenario, drawDevices(random, scenario, given));
}

/** The worksheet of `scenario` with the values `drawn` drawn for it, as an exam part takes it too. */
export function parallelSheet(random: Random, given: string, scenario: Scenario, drawn: Drawn): Worksheet {
  const u = scenario.u;
  // A device by its rating; the unknown one is a resistance U²/P, written exactly, that the text does not give.
  const unknown = given === 'total' ? drawn.devices[drawn.devices.length - 1].id : undefined;
  const branches = drawn.devices.map((d) =>
    part(
      d.id === unknown
        ? { id: d.id, kind: 'resistor', r: `\\frac{${significant(u * u, 12)}}{${d.p}}\\Omega` }
        : { id: d.id, kind: 'resistor', ratedU: engine(volts(u)), ratedP: engine(watts(d.p)) },
    ),
  );
  const circuit = loop(part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(u)) }, { id: 'source' }), parallel(branches, { id: 'loads' }));
  const [off, other] = [drawn.devices[drawn.devices.length - 1], drawn.devices[0]];
  const holds = drawn.i < scenario.fuse;
  const fuse = writer({ fuse: amperes(scenario.fuse), i: amperes(significant(drawn.i, 2)) });
  const known = writer({ u: volts(u) });

  // The sub-tasks as on paper, each under its part.
  const tasks: Localized[] = [
    given === 'total'
      ? { en: 'Calculate the current and the power of the unknown device.', de: 'Berechnen Sie Strom und Leistung des unbekannten Geräts.' }
      : { en: 'Calculate the current of each device, the total current and the total resistance.', de: 'Berechnen Sie den Strom jedes Geräts, den Gesamtstrom und den Gesamtwiderstand.' },
  ];
  return {
    id: 'parallel',
    family: 'B5',
    title: { en: 'Parallel connection', de: 'Parallelschaltung' },
    intro: INTRO,
    scenario: scenarioText(scenario, drawn, given),
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      ...(unknown ? { open: [unknown] } : {}),
      frames: [
        { ...circuit.frames.find((f) => f.id === 'source')!, label: scenario.source },
        { ...circuit.frames.find((f) => f.id === 'loads')!, label: scenario.loads },
      ],
      frameCards: { source: 'parallel', loads: 'parallel' },
      caption: CAPTION,
    },
    parts: [
      {
        title: { en: 'a) Calculation', de: 'a) Berechnung' },
        task: tasks[0],
        stations: [givenStation(givenOf(scenario, drawn, given)), askedStation(askedOf(drawn, given)), ...calculations(scenario, drawn, given), ownStation([])],
      },
      {
        title: { en: 'b) Switched off', de: 'b) Ausgeschaltet' },
        stations: [
          {
            id: 'switched-off',
            kind: 'A7',
            title: { en: 'One device off', de: 'Ein Gerät aus' },
            question: {
              en: `$${off.symbol}$ is switched off. Does each quantity rise, fall or stay?`,
              de: `$${off.symbol}$ wird ausgeschaltet. Steigt, sinkt oder bleibt jede Größe?`,
            },
            check: {
              type: 'tendency',
              changes: [{ part: off.id, remove: true }],
              quantities: random.shuffle([
                { id: 'I', symbol: 'I', part: SOURCE, quantity: 'current' as const },
                { id: 'I1', symbol: `I_${other.symbol.slice(2)}`, part: other.id, quantity: 'current' as const },
                { id: 'U1', symbol: `U_${other.symbol.slice(2)}`, part: other.id, quantity: 'voltage' as const },
              ]),
            },
            cards: ['parallel'],
            caption: { en: 'Think through which branches the switch touches.', de: 'Überlege, welche Zweige der Schalter berührt.' },
            hints: [
              { text: { en: 'What does the other device still have across it?', de: 'Was liegt am anderen Gerät noch an?' } },
              { text: { en: 'The full supply voltage, as before: its current does not change.', de: 'Die volle Versorgungsspannung, wie vorher: Sein Strom ändert sich nicht.' }, card: 'parallel' },
              { text: { en: 'The total is the sum of the branches: one branch fewer, less current.', de: 'Der Gesamtstrom ist die Summe der Zweige: ein Zweig weniger, weniger Strom.' } },
            ],
            solution: {
              en: 'The other devices keep their voltage and current; only the total current falls.',
              de: 'Die anderen Geräte behalten Spannung und Strom; nur der Gesamtstrom sinkt.',
            },
          },
        ],
      },
      { title: { en: 'c) Choosing the fuse', de: 'c) Die Sicherung wählen' }, stations: [fuseChoice(scenario, drawn, given)] },
    ],
    further: [
      {
        id: 'fuse',
        kind: 'A22',
        title: { en: 'The fuse', de: 'Die Sicherung' },
        question: fuse(
          (v) => `The circuit is protected by a fuse of $${v.fuse}$. With every device on, does it hold?`,
          (v) => `Der Stromkreis ist mit $${v.fuse}$ abgesichert. Hält die Sicherung, wenn alle Geräte laufen?`,
        ),
        check: {
          type: 'choice',
          options: [
            {
              id: 'holds',
              text: { en: 'It holds.', de: 'Sie hält.' },
              right: holds,
              ...(holds
                ? {}
                : { why: fuse((v) => `The devices together draw about $${v.i}$, more than $${v.fuse}$.`, (v) => `Die Geräte ziehen zusammen etwa $${v.i}$, mehr als $${v.fuse}$.`) }),
            },
            {
              id: 'trips',
              text: { en: 'It trips.', de: 'Sie löst aus.' },
              right: !holds,
              ...(!holds
                ? {}
                : { why: fuse((v) => `The devices together draw only about $${v.i}$, less than $${v.fuse}$.`, (v) => `Die Geräte ziehen zusammen nur etwa $${v.i}$, weniger als $${v.fuse}$.`) }),
            },
          ],
        },
        after: [given === 'total' ? 'unknown-current' : 'total-current'],
        cards: ['parallel'],
        hints: [
          { text: { en: 'What current flows through the fuse?', de: 'Welcher Strom fließt durch die Sicherung?' } },
          { text: { en: 'It sits in the supply line: the total current of all branches.', de: 'Sie sitzt in der Zuleitung: der Gesamtstrom aller Zweige.' }, card: 'parallel' },
          {
            text: known(
              (v) => `Compare $I = \\frac{P_1 + P_2 + \\dots}{${v.u}}$ with the fuse's rating.`,
              (v) => `Vergleiche $I = \\frac{P_1 + P_2 + \\dots}{${v.u}}$ mit dem Nennstrom der Sicherung.`,
            ),
          },
        ],
        solution: fuse(
          (v) => `The total current is about $${v.i}$; the fuse of $${v.fuse}$ ${holds ? 'holds' : 'trips'}.`,
          (v) => `Der Gesamtstrom ist etwa $${v.i}$; die Sicherung mit $${v.fuse}$ ${holds ? 'hält' : 'löst aus'}.`,
        ),
      },
      {
        id: 'break',
        kind: 'A22',
        title: { en: 'A broken device', de: 'Ein defektes Gerät' },
        question: {
          en: `$${off.symbol}$ breaks inside and no longer conducts. What happens to the other devices?`,
          de: `$${off.symbol}$ geht innen kaputt und leitet nicht mehr. Was passiert mit den anderen Geräten?`,
        },
        check: {
          type: 'choice',
          options: random.shuffle([
            { id: 'carry-on', text: { en: 'They carry on as before.', de: 'Sie laufen weiter wie vorher.' }, right: true },
            {
              id: 'all-off',
              text: { en: 'They all go off.', de: 'Sie gehen alle aus.' },
              why: { en: 'That is series. In parallel each device has its own path to the supply.', de: 'Das wäre in Reihe. Parallel hat jedes Gerät seinen eigenen Weg zur Versorgung.' },
            },
            {
              id: 'more',
              text: { en: 'They get its share and draw more current.', de: 'Sie bekommen seinen Anteil und ziehen mehr Strom.' },
              why: { en: 'Each has the full supply voltage across it, before and after: its current does not change.', de: 'An jedem liegt vorher wie nachher die volle Versorgungsspannung: Sein Strom ändert sich nicht.' },
            },
          ]),
        },
        cards: ['parallel'],
        hints: [
          { text: { en: 'How many paths are there from the supply through the devices?', de: 'Wie viele Wege gibt es von der Versorgung durch die Geräte?' } },
          { text: { en: 'One per device, each between the same two lines.', de: 'Einen je Gerät, jeder zwischen denselben zwei Leitungen.' }, card: 'parallel' },
          { text: { en: 'A gap in one path leaves the others as they were.', de: 'Eine Lücke in einem Weg lässt die anderen, wie sie waren.' } },
        ],
        solution: { en: 'The others carry on unchanged; only the total current falls.', de: 'Die anderen laufen unverändert weiter; nur der Gesamtstrom sinkt.' },
      },
    ],
    cards: [PARALLEL_CARD, POWER, OHM, QUANTITIES],
  };
}

/** A21: the smallest fuse that holds with every device on. */
function fuseChoice(scenario: Scenario, drawn: Drawn, given: string): Station {
  const car = scenario.id === 'car';
  // A vehicle's supply has blade fuses; the mains has circuit breakers.
  const blade = scenario.u < 50;
  const better = { en: 'It holds, but a smaller one does too, and protects the wiring better.', de: 'Sie hält, aber eine kleinere tut es auch und schützt die Leitungen besser.' };
  return componentStation({
    id: 'rating',
    title: { en: 'Which fuse?', de: 'Welche Sicherung?' },
    question: car
      ? { en: 'The lights get a blade fuse of their own. Which is the smallest that holds with every light on?', de: 'Die Beleuchtung bekommt eine eigene Flachsicherung. Welche ist die kleinste, die hält, wenn alle Lampen brennen?' }
      : blade
        ? { en: 'The devices get a blade fuse of their own. Which is the smallest that holds with every device on?', de: 'Die Geräte bekommen eine eigene Flachsicherung. Welche ist die kleinste, die hält, wenn alle Geräte laufen?' }
        : { en: 'The circuit gets a circuit breaker of its own. Which is the smallest that holds with every device on?', de: 'Der Stromkreis bekommt einen eigenen Leitungsschutzschalter. Welcher ist der kleinste, der hält, wenn alle Geräte laufen?' },
    ratings: blade ? BLADE_FUSES : BREAKERS,
    need: drawn.i,
    unit: 'A',
    why: { low: { en: 'The devices together draw more: it would trip.', de: 'Die Geräte ziehen zusammen mehr: Sie würde auslösen.' }, high: better, best: better },
    after: [given === 'total' ? 'unknown-current' : 'total-current'],
    cards: ['parallel'],
    hints: [
      { text: { en: 'What current flows through the fuse?', de: 'Welcher Strom fließt durch die Sicherung?' } },
      { text: { en: 'The total current of all branches.', de: 'Der Gesamtstrom aller Zweige.' }, card: 'parallel' },
      { text: { en: 'Take the smallest rating that is at least that current.', de: 'Nimm den kleinsten Nennstrom, der mindestens so groß ist.' } },
    ],
    solution: { en: 'The smallest rating of at least the total current $I = I_1 + I_2 + \\dots$', de: 'Der kleinste Nennstrom, der mindestens so groß ist wie der Gesamtstrom $I = I_1 + I_2 + \\dots$' },
  });
}

export const PARALLEL: WorksheetGenerator = {
  id: 'parallel',
  family: 'B5',
  title: { en: 'Parallel connection', de: 'Parallelschaltung' },
  summary: { en: 'Parts side by side: one voltage, the currents add up.', de: 'Bauteile nebeneinander: eine Spannung, die Ströme addieren sich.' },
  given: GIVEN,
  make: makeParallel,
};
