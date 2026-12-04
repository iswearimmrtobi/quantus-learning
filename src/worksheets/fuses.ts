import { loop, parallel, part, series } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, engine, ohms, significant, stepped, volts, watts } from '../generate/values';
import type { Localized } from '../texts';
import type { ChoiceOption, InfoCard, Named, Station, Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { OHM, PARALLEL_CARD, POWER, QUANTITIES } from './cards';
import { askedStation, CAPTION, givenStation, INTRO, ownStation, PLACEHOLDER, type Given } from './common';
import { BREAKERS, CABLE_AMPS, componentStation, ratingLabel } from './components';
import { writer } from './text';

/**
 * B22 Fuses and protection: a breaker watches the current and protects the cable; a short circuit
 * drives a current only the wiring limits; a residual current device (RCD) notices current that
 * does not come back. A kitchen circuit overloaded, a lamp cord shorted, a workshop's cable and
 * its breaker, a device with a faulty housing. Body currents appear only as orders of magnitude;
 * nothing here is about working on live parts.
 */

interface Device {
  name: Localized;
  p: number;
}

const device = (en: string, de: string, p: number): Device => ({ name: { en, de }, p });

interface Scenario {
  id: 'kitchen' | 'short' | 'workshop' | 'rcd';
  setting: Localized;
  source: Localized;
  loads: Localized;
  devices: Device[];
  /** How many devices run. */
  count: [number, number];
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'kitchen',
    setting: { en: 'In a kitchen several devices run on one circuit, wired in $1.5\\,\\mathrm{mm^2}$ copper and protected by a $16\\,\\mathrm{A}$ breaker.', de: 'In einer Küche laufen mehrere Geräte an einem Stromkreis, verlegt in $1{,}5\\,\\mathrm{mm^2}$ Kupfer und abgesichert mit $16\\,\\mathrm{A}$.' },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Kitchen', de: 'Küche' },
    devices: [device('toaster', 'Toaster', 800), device('coffee machine', 'Kaffeemaschine', 1200), device('fridge', 'Kühlschrank', 150), device('microwave', 'Mikrowelle', 900), device('radio', 'Radio', 20)],
    count: [2, 3],
  },
  {
    id: 'short',
    setting: {
      en: 'A floor lamp hangs on a long cord; the wiring from the meter to the lamp and back has a loop resistance $R_S$. The cord gets crushed under a cupboard, and its two cores touch.',
      de: 'Eine Stehlampe hängt an einer langen Leitung; die Leitungen vom Zähler zur Lampe und zurück haben den Schleifenwiderstand $R_S$. Die Leitung wird unter einem Schrank gequetscht, und ihre beiden Adern berühren sich.',
    },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Lamp', de: 'Lampe' },
    devices: [device('lamp', 'Lampe', 60), device('lamp', 'Lampe', 100), device('lamp', 'Lampe', 40)],
    count: [1, 1],
  },
  {
    id: 'workshop',
    setting: { en: 'A workshop gets a new circuit in $2.5\\,\\mathrm{mm^2}$ copper for its tools.', de: 'Eine Werkstatt bekommt einen neuen Stromkreis in $2{,}5\\,\\mathrm{mm^2}$ Kupfer für ihre Werkzeuge.' },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Workshop', de: 'Werkstatt' },
    devices: [device('saw', 'Säge', 1800), device('drill', 'Bohrmaschine', 700), device('vacuum cleaner', 'Staubsauger', 1000), device('work lamp', 'Arbeitsleuchte', 60), device('grinder', 'Schleifer', 900)],
    count: [2, 3],
  },
  {
    id: 'rcd',
    setting: {
      en: 'The metal housing of an old washing machine has come in touch with the live core inside. Anyone touching it would close a second path through their body to earth.',
      de: 'Das Metallgehäuse einer alten Waschmaschine hat innen Kontakt mit dem spannungsführenden Leiter bekommen. Wer es berührt, schlösse einen zweiten Weg durch seinen Körper zur Erde.',
    },
    source: { en: 'Mains', de: 'Netz' },
    loads: { en: 'Washing machine', de: 'Waschmaschine' },
    devices: [device('washing machine', 'Waschmaschine', 2000), device('washing machine', 'Waschmaschine', 2200), device('washing machine', 'Waschmaschine', 1800)],
    count: [1, 1],
  },
];

/** What the task gives of the devices: their power, or the current a clamp meter shows. */
export const GIVEN: Variant[] = [
  { id: 'powers', label: { en: 'The devices’ power', de: 'Die Leistung der Geräte' } },
  { id: 'currents', label: { en: 'The devices’ currents, measured', de: 'Die Ströme der Geräte, gemessen' } },
];

export const SOURCE = 'U';
/** The wiring's loop resistance in the short-circuit task, and the body's path in the RCD task. */
export const LOOP = 'RS';
export const BODY = 'RK';
const MAINS = 230;
/** A body's resistance from hand to feet, as an order of magnitude, ohms. */
const BODY_OHMS = 1000;

export interface Drawn {
  devices: (Device & { id: string; symbol: string; i: number })[];
  /** The loop resistance, ohms (short circuit only). */
  rs: number;
  /** The total current, amperes. */
  i: number;
}

/** Draws devices that load the circuit sensibly: the kitchen and workshop within their breaker. */
export function drawDevices(random: Random, scenario: Scenario, given: string): Drawn {
  return drawUntil(
    () => {
      const n = random.int(...scenario.count);
      const chosen = random.shuffle(scenario.devices).slice(0, n);
      const devices = chosen.map((d, k) => {
        // A measured current is shown to a tenth of an ampere; the power is what it gives.
        const i = given === 'currents' ? significant(Math.round((d.p / MAINS) * 10) / 10 || 0.1, 12) : significant(d.p / MAINS, 12);
        return { ...d, p: given === 'currents' ? significant(i * MAINS, 12) : d.p, i, id: `R${k + 1}`, symbol: `R_${k + 1}` };
      });
      return { devices, rs: stepped(random, 0.4, 1.2, 0.1), i: significant(devices.reduce((s, d) => s + d.i, 0), 12) };
    },
    (d) => (scenario.id === 'kitchen' ? d.i < 0.9 * 16 && d.i + 2000 / MAINS > 16 : scenario.id === 'workshop' ? d.i > 6 && d.i < 19 : true),
  );
}

const resistanceOf = (p: number) => `\\frac{${MAINS * MAINS}}{${p}}\\Omega`;

const FUSE_CARD: InfoCard = {
  id: 'fuse',
  title: { en: 'Fuse and breaker', de: 'Sicherung und Leitungsschutzschalter' },
  body: [
    {
      en: 'A breaker sits where the circuit leaves the distribution board and watches the current through it, the sum of every device’s. It protects the cable: a cable carrying more than it is made for heats up, its insulation can melt and start a fire.',
      de: 'Ein Leitungsschutzschalter sitzt dort, wo der Stromkreis den Verteiler verlässt, und überwacht den Strom hindurch, die Summe der Ströme aller Geräte. Er schützt die Leitung: Eine Leitung, die mehr Strom führt, als sie verträgt, wird heiß, ihre Isolierung kann schmelzen und einen Brand auslösen.',
    },
    {
      en: 'So the breaker must hold the current of the devices, and trip before the cable is overloaded: $I_B \\le I_n \\le I_Z$. A slight overload trips it after a while; a short circuit, many times its rating, at once.',
      de: 'Darum muss der Schalter den Strom der Geräte halten und auslösen, bevor die Leitung überlastet ist: $I_B \\le I_n \\le I_Z$. Eine leichte Überlast löst ihn nach einer Weile aus, ein Kurzschluss, ein Vielfaches seines Nennstroms, sofort.',
    },
    {
      en: 'What a copper cable in a wall may carry, simplified: $1.5\\,\\mathrm{mm^2}$ 16 A, $2.5\\,\\mathrm{mm^2}$ 20 A, $4\\,\\mathrm{mm^2}$ 25 A. Electrical installations are work for a qualified electrician.',
      de: 'Welchen Strom eine Kupferleitung in der Wand führen darf, vereinfacht: $1{,}5\\,\\mathrm{mm^2}$ 16 A, $2{,}5\\,\\mathrm{mm^2}$ 20 A, $4\\,\\mathrm{mm^2}$ 25 A. Elektroinstallationen sind Arbeit für eine Elektrofachkraft.',
    },
  ],
  formula: 'I_B \\le I_n \\le I_Z \\qquad I_k = \\frac{U}{R_S}',
};

const RCD_CARD: InfoCard = {
  id: 'rcd',
  title: { en: 'Residual current device (RCD)', de: 'Fehlerstromschutzschalter (FI, RCD)' },
  body: [
    {
      en: 'An RCD compares the current going out on the live core with the current coming back on the neutral. Normally both are equal. If some current takes another way, through a faulty housing and a person to earth, the difference trips it within a fraction of a second.',
      de: 'Ein FI-Schalter vergleicht den Strom, der auf dem Außenleiter hinfließt, mit dem, der auf dem Neutralleiter zurückkommt. Normalerweise sind beide gleich. Nimmt ein Teil des Stroms einen anderen Weg, über ein fehlerhaftes Gehäuse und einen Menschen zur Erde, löst ihn der Unterschied in Bruchteilen einer Sekunde aus.',
    },
    {
      en: 'A current of a few tens of milliamperes through the body can already be life-threatening; that is why RCDs for sockets trip at 30 mA. A breaker does not notice such a small current at all. Never touch a device that may be faulty: unplug it, or switch the circuit off, and have it checked.',
      de: 'Schon ein Strom von einigen zehn Milliampere durch den Körper kann lebensgefährlich sein; darum lösen FI-Schalter für Steckdosen bei 30 mA aus. Ein Leitungsschutzschalter bemerkt einen so kleinen Strom gar nicht. Fasse ein Gerät, das defekt sein kann, nie an: Zieh den Stecker oder schalte den Stromkreis ab, und lass es prüfen.',
    },
  ],
  formula: 'I_{\\Delta} = I_{\\mathrm{hin}} - I_{\\mathrm{zurück}} \\qquad I_{\\Delta n} = 30\\,\\mathrm{mA}',
};

const both = (text: string): Localized => ({ en: text, de: text });

/** A5: the mains voltage, each device's power or current measured, the loop resistance of a short circuit. */
function givenOf(d: Drawn, given: string, short: boolean): Given[] {
  return [
    { id: 'U', symbol: 'U', value: '230\\,\\mathrm{V}' },
    ...d.devices.map((x) => {
      const say = writer({ p: watts(x.p), i: amperes(x.i) });
      const k = x.symbol.slice(2);
      return given === 'currents' ? { id: `I${k}`, symbol: `I_${k}`, value: say((v) => v.i, (v) => v.i) } : { id: `P${k}`, symbol: `P_${k}`, value: say((v) => v.p, (v) => v.p) };
    }),
    ...(short ? [{ id: 'RS', symbol: 'R_S', value: writer({ rs: ohms(d.rs) })((v) => v.rs, (v) => v.rs) }] : []),
  ];
}

/** A28: the current through the breaker; with a short circuit also its current; through a body, the body current. */
function askedOf(scenario: string): Named[] {
  if (scenario === 'rcd') return [{ id: 'IK', symbol: 'I_K', names: ['I_K', 'I_{\\mathrm{K}}', 'I_F'] }];
  return [{ id: 'I', symbol: 'I' }, ...(scenario === 'short' ? [{ id: 'Ik', symbol: 'I_k', names: ['I_k', 'I_{\\mathrm{KS}}'] }] : [])];
}

export function makeFuses(random: Random, given: string): Worksheet {
  const scenario = random.pick(SCENARIOS);
  const d = drawDevices(random, scenario, given);
  const supply = part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(MAINS)) }, { id: 'source' });
  // A device by its rating; measured by a clamp meter, its resistance is open: the text does not give it.
  const branches = d.devices.map((x) =>
    part(given === 'currents' ? { id: x.id, kind: 'resistor', r: resistanceOf(x.p) } : { id: x.id, kind: 'resistor', ratedU: engine(volts(MAINS)), ratedP: engine(watts(x.p)) }),
  );
  const load =
    scenario.id === 'short'
      ? // The frame holds the lamp alone, at the top where its label is clear: the loop resistance is the wiring's.
        series([part({ id: LOOP, kind: 'resistor', r: engine(ohms(d.rs)) }), { ...branches[0], frame: { id: 'loads' } }])
      : scenario.id === 'rcd'
        ? parallel([branches[0], part({ id: BODY, kind: 'resistor', r: engine(ohms(BODY_OHMS)) })], { id: 'loads' })
        : parallel(branches, { id: 'loads' });
  const circuit = loop(supply, load);
  const list = (language: 'en' | 'de') =>
    d.devices
      .map((x) => {
        const say = writer({ p: watts(x.p), i: amperes(x.i) });
        const value = given === 'currents' ? say((v) => v.i, (v) => v.i)[language] : say((v) => v.p, (v) => v.p)[language];
        return `${x.name[language]} $${x.symbol}$ ($${value}$)`;
      })
      .join(', ');
  const extra =
    scenario.id === 'short'
      ? writer({ rs: ohms(d.rs) })((v) => ` The loop resistance is $R_S = ${v.rs}$.`, (v) => ` Der Schleifenwiderstand ist $R_S = ${v.rs}$.`)
      : scenario.id === 'rcd'
        ? { en: ' The path through a body to earth is about $R_K \\approx 1\\,\\mathrm{k\\Omega}$.', de: ' Der Weg durch einen Körper zur Erde hat etwa $R_K \\approx 1\\,\\mathrm{k\\Omega}$.' }
        : { en: '', de: '' };
  const devicesText = {
    en: ` ${given === 'currents' ? 'A clamp meter shows' : 'Running'}: ${list('en')}, at $230\\,\\mathrm{V}$.${extra.en}`,
    de: ` ${given === 'currents' ? 'Eine Stromzange zeigt' : 'Es laufen'}: ${list('de')}, an $230\\,\\mathrm{V}$.${extra.de}`,
  };

  const total: Station = {
    id: 'total',
    kind: 'A10',
    title: { en: 'Current through the breaker', de: 'Strom durch den Schalter' },
    question: { en: 'What current flows through the breaker with every device on?', de: 'Welcher Strom fließt durch den Leitungsschutzschalter, wenn alle Geräte laufen?' },
    check: { type: 'value', part: SOURCE, quantity: 'current' },
    placeholder: PLACEHOLDER.current,
    cards: ['parallel', 'fuse'],
    hints: [
      { text: { en: 'Where does the breaker sit?', de: 'Wo sitzt der Schalter?' }, card: 'fuse' },
      { text: { en: 'In the line every device’s current flows through: it sees their sum.', de: 'In der Leitung, durch die der Strom jedes Geräts fließt: Er sieht ihre Summe.' }, card: 'parallel' },
      { text: given === 'currents' ? both('$I = I_1 + I_2 + \\dots$') : both('$I = \\frac{P_1 + P_2 + \\dots}{U}$') },
    ],
    solution: given === 'currents' ? both('$I = I_1 + I_2 + \\dots$') : both('$I = \\frac{P_1 + P_2 + \\dots}{U}$'),
  };

  const stations: Station[] = [];
  const further: Station[] = [];
  switch (scenario.id) {
    case 'kitchen': {
      stations.push(total, whyBreaker(random));
      const kettle = significant(2000 / MAINS, 12);
      const trips = d.i + kettle > 16;
      further.push({
        id: 'kettle',
        kind: 'A22',
        title: { en: 'And the kettle too', de: 'Und noch der Wasserkocher' },
        question: { en: 'A kettle of $2000\\,\\mathrm{W}$ is switched on as well. Does the 16 A breaker hold?', de: 'Dazu wird ein Wasserkocher mit $2000\\,\\mathrm{W}$ eingeschaltet. Hält der 16-A-Schalter?' },
        check: {
          type: 'choice',
          options: [
            { id: 'trips', text: { en: 'It trips after a while.', de: 'Er löst nach einer Weile aus.' }, right: trips, ...(trips ? {} : { why: { en: 'The total stays below 16 A.', de: 'Die Summe bleibt unter 16 A.' } }) },
            { id: 'holds', text: { en: 'It holds.', de: 'Er hält.' }, right: !trips, ...(!trips ? {} : { why: { en: 'The kettle adds almost 9 A: together more than 16 A.', de: 'Der Wasserkocher bringt fast 9 A dazu: zusammen mehr als 16 A.' } }) },
          ],
        },
        after: ['total'],
        cards: ['fuse'],
        hints: [
          { text: { en: 'What current does the kettle draw?', de: 'Welchen Strom zieht der Wasserkocher?' } },
          { text: both('$I = \\frac{2000\\,\\mathrm{W}}{230\\,\\mathrm{V}} \\approx 8{,}7\\,\\mathrm{A}$') },
          { text: { en: 'Add it to the total and compare with 16 A.', de: 'Addiere ihn zur Summe und vergleiche mit 16 A.' }, card: 'fuse' },
        ],
        solution: { en: 'Together more than 16 A: the breaker trips, and protects the cable.', de: 'Zusammen mehr als 16 A: Der Schalter löst aus und schützt die Leitung.' },
      });
      break;
    }
    case 'workshop': {
      const cable = CABLE_AMPS[2.5];
      stations.push(
        total,
        componentStation({
          id: 'rating',
          title: { en: 'Which breaker?', de: 'Welcher Schalter?' },
          question: { en: 'Which breaker holds the tools’ current and still protects the $2.5\\,\\mathrm{mm^2}$ cable (rated for 20 A)?', de: 'Welcher Schalter hält den Strom der Werkzeuge und schützt doch die Leitung mit $2{,}5\\,\\mathrm{mm^2}$ (belastbar mit 20 A)?' },
          ratings: BREAKERS,
          need: d.i,
          most: cable,
          unit: 'A',
          why: {
            low: { en: 'The tools draw more: it would trip in normal work.', de: 'Die Werkzeuge ziehen mehr: Er würde schon bei normaler Arbeit auslösen.' },
            high: { en: 'Above the cable’s rating: the cable could overheat before it trips.', de: 'Größer als die Belastbarkeit der Leitung: Die Leitung könnte überhitzen, bevor er auslöst.' },
            best: { en: 'That one protects too, but a smaller one holds as well and trips sooner on an overload.', de: 'Der schützt auch, aber ein kleinerer hält ebenso und löst bei Überlast früher aus.' },
          },
          after: ['total'],
          cards: ['fuse'],
          hints: [
            { text: { en: 'Which two currents must the breaker lie between?', de: 'Zwischen welchen zwei Strömen muss der Schalter liegen?' }, card: 'fuse' },
            { text: { en: 'At least the tools’ current, at most what the cable is rated for.', de: 'Mindestens der Strom der Werkzeuge, höchstens die Belastbarkeit der Leitung.' } },
            { text: both('$I_B \\le I_n \\le I_Z = 20\\,\\mathrm{A}$') },
          ],
          solution: { en: 'The smallest rating between the tools’ current and 20 A.', de: 'Der kleinste Nennstrom zwischen dem Strom der Werkzeuge und 20 A.' },
        }),
        whyBreaker(random),
      );
      break;
    }
    case 'short': {
      const lamp = d.devices[0];
      stations.push(
        { ...total, title: { en: 'The lamp’s current', de: 'Der Strom der Lampe' }, question: { en: 'What current flows while the lamp is on and the cord is whole?', de: 'Welcher Strom fließt, solange die Lampe brennt und die Leitung heil ist?' } },
        {
          id: 'short',
          kind: 'A10',
          title: { en: 'Short-circuit current', de: 'Kurzschlussstrom' },
          question: { en: 'The cores touch: the lamp is bridged. What current flows now, until the breaker trips?', de: 'Die Adern berühren sich: Die Lampe ist überbrückt. Welcher Strom fließt jetzt, bis der Schalter auslöst?' },
          check: { type: 'value', part: SOURCE, quantity: 'current', changes: [{ part: lamp.id, bridge: true }] },
          placeholder: '300A',
          after: ['total'],
          cards: ['fuse'],
          hints: [
            { text: { en: 'What is left in the loop when the lamp is bridged?', de: 'Was bleibt im Stromkreis, wenn die Lampe überbrückt ist?' } },
            { text: { en: 'Only the wiring, $R_S$.', de: 'Nur die Leitungen, $R_S$.' }, card: 'fuse' },
            { text: both('$I_k = \\frac{U}{R_S}$') },
          ],
          solution: both('$I_k = \\frac{U}{R_S}$'),
        },
        {
          id: 'instant',
          kind: 'A6',
          title: { en: 'How fast does it trip?', de: 'Wie schnell löst er aus?' },
          question: { en: 'The circuit has a 16 A breaker of type B, which trips at once from five times its rating. What happens?', de: 'Der Stromkreis hat einen 16-A-Schalter vom Typ B, der ab dem Fünffachen seines Nennstroms sofort auslöst. Was passiert?' },
          check: {
            type: 'choice',
            options: random.shuffle([
              { id: 'at-once', text: { en: 'It trips at once: the current is far above 80 A.', de: 'Er löst sofort aus: Der Strom liegt weit über 80 A.' }, right: true },
              { id: 'later', text: { en: 'It trips after some minutes, as with an overload.', de: 'Er löst nach einigen Minuten aus, wie bei Überlast.' }, why: { en: 'Some minutes are for a slight overload; this is many times 16 A.', de: 'Minuten sind es bei leichter Überlast; das hier ist ein Vielfaches von 16 A.' } },
              { id: 'never', text: { en: 'It does not trip: the lamp is off, so no current flows.', de: 'Er löst nicht aus: Die Lampe ist aus, also fließt kein Strom.' }, why: { en: 'The lamp is bridged, not cut off: the current flows through the touching cores, and is huge.', de: 'Die Lampe ist überbrückt, nicht abgetrennt: Der Strom fließt über die sich berührenden Adern, und er ist riesig.' } },
            ]),
          },
          after: ['short'],
          cards: ['fuse'],
          hints: [
            { text: { en: 'How many times 16 A is the short-circuit current?', de: 'Das Wievielfache von 16 A ist der Kurzschlussstrom?' } },
            { text: { en: 'Far more than five times.', de: 'Weit mehr als das Fünffache.' }, card: 'fuse' },
            { text: { en: 'From five times its rating, a type B breaker trips magnetically, in milliseconds.', de: 'Ab dem Fünffachen löst ein Typ-B-Schalter magnetisch aus, in Millisekunden.' } },
          ],
          solution: { en: 'It trips at once, before the cord can heat up.', de: 'Er löst sofort aus, bevor sich die Leitung erhitzen kann.' },
        },
      );
      break;
    }
    case 'rcd': {
      stations.push(
        {
          id: 'body',
          kind: 'A10',
          title: { en: 'Current through a body, roughly', de: 'Strom durch einen Körper, ungefähr' },
          question: { en: 'About how large would the current through a body touching the housing be? An estimate within a factor of 2 counts.', de: 'Wie groß wäre ungefähr der Strom durch einen Körper, der das Gehäuse berührt? Eine Schätzung auf den Faktor 2 genau zählt.' },
          check: { type: 'value', part: BODY, quantity: 'current', factor: 2 },
          placeholder: '200mA',
          cards: ['rcd', 'ohm'],
          hints: [
            { text: { en: 'What voltage is across the body’s path?', de: 'Welche Spannung liegt am Weg durch den Körper?' } },
            { text: { en: 'The full mains voltage, from the housing to earth.', de: 'Die volle Netzspannung, vom Gehäuse zur Erde.' }, card: 'rcd' },
            { text: both('$I_K \\approx \\frac{230\\,\\mathrm{V}}{1\\,\\mathrm{k\\Omega}}$') },
          ],
          solution: { en: 'About $0.2\\,\\mathrm{A}$: several times what is life-threatening.', de: 'Etwa $0{,}2\\,\\mathrm{A}$: ein Vielfaches dessen, was lebensgefährlich ist.' },
        },
        {
          id: 'what',
          kind: 'A6',
          title: { en: 'What does the RCD notice?', de: 'Was bemerkt der FI-Schalter?' },
          question: { en: 'Why does an RCD trip here, where the 16 A breaker does not?', de: 'Warum löst hier ein FI-Schalter aus, der 16-A-Schalter aber nicht?' },
          check: {
            type: 'choice',
            options: random.shuffle([
              { id: 'difference', text: { en: 'It notices that less current comes back than goes out.', de: 'Er bemerkt, dass weniger Strom zurückkommt als hinfließt.' }, right: true },
              { id: 'large', text: { en: 'It trips at large currents, sooner than the breaker.', de: 'Er löst bei großen Strömen aus, früher als der Leitungsschutzschalter.' }, why: { en: 'The total current is hardly larger: the RCD looks at the difference, not the size.', de: 'Der Gesamtstrom ist kaum größer: Der FI-Schalter schaut auf den Unterschied, nicht auf die Größe.' } },
              { id: 'voltage', text: { en: 'It notices the voltage on the housing.', de: 'Er bemerkt die Spannung am Gehäuse.' }, why: { en: 'It measures currents only: it trips once current flows away to earth.', de: 'Er misst nur Ströme: Er löst aus, sobald Strom zur Erde abfließt.' } },
            ]),
          },
          after: ['body'],
          cards: ['rcd'],
          hints: [
            { text: { en: 'Where does the current through the body go?', de: 'Wohin fließt der Strom durch den Körper?' } },
            { text: { en: 'To earth: it does not come back on the neutral.', de: 'Zur Erde: Er kommt nicht über den Neutralleiter zurück.' }, card: 'rcd' },
            { text: { en: 'The breaker sees a little more current than usual; the RCD sees a difference of a few hundred mA.', de: 'Der Leitungsschutzschalter sieht etwas mehr Strom als sonst; der FI-Schalter einen Unterschied von einigen hundert mA.' } },
          ],
          solution: { en: 'An RCD trips on the difference between the current out and the current back.', de: 'Ein FI-Schalter löst beim Unterschied zwischen Hin- und Rückstrom aus.' },
        },
        rcdChoice(),
      );
      break;
    }
  }

  // The sub-tasks as on paper, each under its part.
  const tasks: Localized[] = [
    scenario.id === 'rcd'
      ? { en: 'Estimate the current through a body, and say why an RCD protects.', de: 'Schätzen Sie den Strom durch einen Körper ab, und begründen Sie, warum ein FI-Schalter schützt.' }
      : scenario.id === 'short'
        ? { en: 'Calculate the current before and after the short circuit, and say how the breaker reacts.', de: 'Berechnen Sie den Strom vor und nach dem Kurzschluss, und geben Sie an, wie der Schalter reagiert.' }
        : { en: 'Calculate the current through the breaker, and say what the breaker protects.', de: 'Berechnen Sie den Strom durch den Schalter, und geben Sie an, was der Schalter schützt.' },
  ];
  return {
    id: 'fuses',
    family: 'B22',
    title: { en: 'Fuses and protection', de: 'Sicherungen und Schutz' },
    intro: INTRO,
    scenario: { en: `${scenario.setting.en}${devicesText.en}`, de: `${scenario.setting.de}${devicesText.de}` },
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      ...(given === 'currents' ? { open: d.devices.map((x) => x.id) } : {}),
      frames: [
        { ...circuit.frames.find((f) => f.id === 'source')!, label: scenario.source },
        { ...circuit.frames.find((f) => f.id === 'loads')!, label: scenario.loads },
      ],
      frameCards: { source: 'fuse', loads: scenario.id === 'rcd' ? 'rcd' : 'parallel' },
      caption: CAPTION,
    },
    parts: [
      {
        title: { en: 'a) Protection', de: 'a) Schutz' },
        task: tasks[0],
        stations: [givenStation(givenOf(d, given, scenario.id === 'short')), askedStation(askedOf(scenario.id)), ...stations, ownStation([])],
      },
    ],
    further,
    cards: [FUSE_CARD, RCD_CARD, PARALLEL_CARD, POWER, OHM, QUANTITIES],
  };
}

/** A6: what a breaker protects. */
function whyBreaker(random: Random): Station {
  const options: ChoiceOption[] = [
    { id: 'cable', text: { en: 'The cable: it must not carry more than it is made for, or it overheats.', de: 'Die Leitung: Sie darf nicht mehr Strom führen, als sie verträgt, sonst überhitzt sie.' }, right: true },
    { id: 'devices', text: { en: 'The devices: each would break with too much current.', de: 'Die Geräte: Jedes ginge bei zu viel Strom kaputt.' }, why: { en: 'Each device draws its own current, whatever the others do; the breaker watches their sum in the cable.', de: 'Jedes Gerät zieht seinen eigenen Strom, egal was die anderen tun; der Schalter überwacht ihre Summe in der Leitung.' } },
    { id: 'people', text: { en: 'People: it trips when someone touches a live part.', de: 'Menschen: Er löst aus, wenn jemand ein spannungsführendes Teil berührt.' }, why: { en: 'A current through a body is far too small for a breaker to notice; that is what an RCD is for.', de: 'Ein Strom durch einen Körper ist viel zu klein, als dass ein Leitungsschutzschalter ihn bemerkte; dafür gibt es den FI-Schalter.' } },
  ];
  return {
    id: 'why',
    kind: 'A6',
    title: { en: 'What does the breaker protect?', de: 'Was schützt der Leitungsschutzschalter?' },
    question: { en: 'What is the breaker of a circuit for?', de: 'Wofür ist der Leitungsschutzschalter eines Stromkreises da?' },
    check: { type: 'choice', options: random.shuffle(options) },
    cards: ['fuse'],
    hints: [
      { text: { en: 'What current does it watch?', de: 'Welchen Strom überwacht er?' }, card: 'fuse' },
      { text: { en: 'The sum of all devices, in the one cable they share.', de: 'Die Summe aller Geräte, in der einen Leitung, die sie teilen.' } },
      { text: { en: 'What heats up when that sum is too large?', de: 'Was wird heiß, wenn diese Summe zu groß ist?' } },
    ],
    solution: { en: 'It protects the cable from overheating.', de: 'Er schützt die Leitung vor Überhitzung.' },
  };
}

/** A21: the RCD for sockets: the largest trip current that still protects people. */
function rcdChoice(): Station {
  const ratings = [0.01, 0.03, 0.1, 0.3, 0.5];
  return {
    id: 'rating',
    kind: 'A21',
    title: { en: 'Which RCD for the sockets?', de: 'Welcher FI-Schalter für die Steckdosen?' },
    question: { en: 'Which rated trip current must an RCD for sockets have, to protect people?', de: 'Welchen Bemessungsfehlerstrom muss ein FI-Schalter für Steckdosen haben, um Menschen zu schützen?' },
    check: {
      type: 'component',
      options: ratings.map((value) => ({ id: String(value), label: ratingLabel(value * 1000, 'mA'), value })),
      max: 0.03,
      best: 'largest',
      why: {
        low: { en: 'Smaller than any RCD that is sold.', de: 'Kleiner als jeder FI-Schalter, den es gibt.' },
        high: { en: 'That trips only at currents that can already be life-threatening: it protects against fire, not people.', de: 'Der löst erst bei Strömen aus, die schon lebensgefährlich sein können: Er schützt vor Brand, nicht aber Menschen.' },
        best: { en: 'That protects too, but trips at the slightest leakage of healthy devices: the standard for sockets is the next one up.', de: 'Der schützt auch, löst aber schon beim kleinsten Ableitstrom gesunder Geräte aus: Für Steckdosen gilt der nächstgrößere.' },
      },
    },
    after: ['what'],
    cards: ['rcd'],
    hints: [
      { text: { en: 'From which current on does a current through the body become dangerous?', de: 'Ab welchem Strom wird ein Strom durch den Körper gefährlich?' } },
      { text: { en: 'From a few tens of milliamperes.', de: 'Ab einigen zehn Milliampere.' }, card: 'rcd' },
      { text: { en: 'Sockets get the one of 30 mA.', de: 'Für Steckdosen nimmt man den mit 30 mA.' } },
    ],
    solution: { en: '$I_{\\Delta n} = 30\\,\\mathrm{mA}$', de: '$I_{\\Delta n} = 30\\,\\mathrm{mA}$' },
  };
}

export const FUSES: WorksheetGenerator = {
  id: 'fuses',
  family: 'B22',
  title: { en: 'Fuses and protection', de: 'Sicherungen und Schutz' },
  summary: { en: 'Which fuse protects a cable and its loads, and when it trips.', de: 'Welche Sicherung Leitung und Verbraucher schützt, und wann sie auslöst.' },
  given: GIVEN,
  make: makeFuses,
};
