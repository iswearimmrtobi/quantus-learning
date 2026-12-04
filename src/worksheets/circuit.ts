import type { EditorElement } from '@quantus/circuit/model';
import { bridged } from '../check';
import { loop, parallel, part } from '../generate/circuit';
import type { Random } from '../generate/random';
import { amperes, drawUntil, engine, isNice, stepped, volts } from '../generate/values';
import type { Localized } from '../texts';
import type { ChoiceOption, InfoCard, Station, Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { QUANTITIES } from './cards';
import { askedStation, CAPTION, givenStation, INTRO, PLACEHOLDER } from './common';
import { writer } from './text';

/**
 * B0 The circuit: before any law, what a circuit is. Current flows only round a closed loop; an
 * ideal wire has the same potential at both ends, so no voltage lies across it, and the whole
 * voltage of the source lies across the load; the current is the same everywhere in the loop.
 * Open and short circuit, and where a meter goes. The task gives the source's voltage and the
 * current measured in the line; what the load gets is asked.
 */

interface Scenario {
  id: string;
  setting: Localized;
  source: Localized;
  device: Localized;
  /** Voltages of the source, volts. */
  u: number[];
  /** The current measured, amperes: from, to, step. */
  current: [number, number, number];
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'torch',
    setting: { en: 'A torch: a battery, a switch, a lamp, and the wires between them.', de: 'Eine Taschenlampe: eine Batterie, ein Schalter, eine Lampe und die Drähte dazwischen.' },
    source: { en: 'Battery', de: 'Batterie' },
    device: { en: 'Lamp', de: 'Lampe' },
    u: [3, 4.5],
    current: [0.2, 0.5, 0.05],
  },
  {
    id: 'bicycle',
    setting: { en: 'The rear light of a bicycle hangs on its battery pack by two thin wires.', de: 'Das Rücklicht eines Fahrrads hängt mit zwei dünnen Drähten an seinem Akku.' },
    source: { en: 'Battery pack', de: 'Akku' },
    device: { en: 'Rear light', de: 'Rücklicht' },
    u: [6],
    current: [0.1, 0.4, 0.05],
  },
  {
    id: 'doorbell',
    setting: { en: 'A bell transformer feeds the doorbell through a long bell wire and the push button at the door.', de: 'Ein Klingeltrafo speist die Türklingel über einen langen Klingeldraht und den Taster an der Tür.' },
    source: { en: 'Bell transformer', de: 'Klingeltrafo' },
    device: { en: 'Doorbell', de: 'Türklingel' },
    u: [8, 12],
    current: [0.5, 1, 0.1],
  },
  {
    id: 'railway',
    setting: { en: 'On a model railway a signal lamp hangs on the transformer by its two wires.', de: 'Auf einer Modelleisenbahn hängt eine Signallampe mit ihren zwei Drähten am Trafo.' },
    source: { en: 'Transformer', de: 'Trafo' },
    device: { en: 'Signal lamp', de: 'Signallampe' },
    u: [12, 16],
    current: [0.05, 0.1, 0.01],
  },
];

/** What the task gives: the source's voltage and the current measured in the line. */
export const GIVEN: Variant[] = [{ id: 'measured', label: { en: 'Voltage of the source, current in the line', de: 'Spannung der Quelle, Strom in der Leitung' } }];

export const SOURCE = 'U';
export const DEVICE = 'R';

/** The info card: the loop, the ideal wire and its one potential, open and short circuit. */
export const CIRCUIT_CARD: InfoCard = {
  id: 'circuit',
  title: { en: 'The circuit', de: 'Der Stromkreis' },
  body: [
    {
      en: 'Current flows only round a closed loop: from the source through the load and back to the source. Where the loop is open, no current flows anywhere in it.',
      de: 'Strom fließt nur in einem geschlossenen Kreis: von der Quelle durch die Last und zurück zur Quelle. Ist der Kreis irgendwo offen, fließt nirgends in ihm Strom.',
    },
    {
      en: 'An ideal wire holds nothing back: both its ends are at the same potential, so no voltage lies across it. All points joined by wire are one node, at one potential.',
      de: 'Ein idealer Draht hemmt nichts: Seine beiden Enden haben dasselbe Potenzial, an ihm liegt also keine Spannung. Alle Punkte, die ein Draht verbindet, sind ein Knoten mit einem Potenzial.',
    },
    {
      en: 'A voltage is the difference of potential between two points: measured across a part, with the voltmeter beside it. A current flows through a part: measured with the ammeter in the loop, in its path.',
      de: 'Eine Spannung ist der Potenzialunterschied zwischen zwei Punkten: gemessen an einem Bauteil, mit dem Spannungsmesser daneben. Ein Strom fließt durch ein Bauteil: gemessen mit dem Strommesser im Kreis, in seinem Weg.',
    },
    {
      en: 'Open circuit: no current, and the whole voltage of the source lies across the gap. Short circuit: a wire across a part, which then gets no voltage; the current is held back only by what is left.',
      de: 'Leerlauf (offener Kreis): kein Strom, und die ganze Spannung der Quelle liegt an der Unterbrechung. Kurzschluss: ein Draht über einem Bauteil, an dem dann keine Spannung mehr liegt; den Strom begrenzt nur noch, was übrig bleibt.',
    },
  ],
  formula: 'U_{\\text{Draht}} = 0 \\qquad U_L = U \\qquad I_L = I',
};

/** Draws the source's voltage and a current measured to two digits. */
function drawValues(random: Random, scenario: Scenario) {
  return drawUntil(
    () => ({ u: random.pick(scenario.u), i: stepped(random, ...scenario.current) }),
    (v) => isNice(v.i, 2),
  );
}

/** The figure's loop with the wire across the top taken out: the circuit open there. */
const opened = (elements: EditorElement[]) => elements.filter((e) => !(e.kind === 'wire' && e.y === 0 && e.y2 === 0 && e.bends === undefined));

/** A6 with pictures: which of three circuits makes the load work. */
function closedStation(random: Random, u: string, scenario: Scenario): Station {
  const source = part({ id: SOURCE, kind: 'voltageSource', u });
  const lamp = part({ id: DEVICE, kind: 'resistor' });
  const closed = loop(source, lamp).elements;
  // A wire beside the load: drawn as a part first, then made a wire between its terminals.
  const shorted = loop(source, parallel([lamp, part({ id: 'W', kind: 'resistor' })])).elements.map((e) => (e.id === 'W' ? { ...e, ...bridged(e) } : e));
  const options: ChoiceOption[] = [
    { id: 'closed', text: { en: 'A closed loop through the load', de: 'Ein geschlossener Kreis durch die Last' }, picture: closed, right: true },
    {
      id: 'open',
      text: { en: 'One wire is missing', de: 'Ein Draht fehlt' },
      picture: opened(closed),
      why: { en: 'The loop is open: no current can flow anywhere in it, not even in the part that is still joined.', de: 'Der Kreis ist offen: Nirgends in ihm kann Strom fließen, auch nicht im Teil, der noch verbunden ist.' },
    },
    {
      id: 'shorted',
      text: { en: 'A wire beside the load', de: 'Ein Draht neben der Last' },
      picture: shorted,
      why: {
        en: 'Both ends of the load are joined by wire: they are at the same potential, so the load gets no voltage. The current takes the wire, a short circuit.',
        de: 'Beide Enden der Last sind durch einen Draht verbunden: Sie haben dasselbe Potenzial, die Last bekommt keine Spannung. Der Strom nimmt den Draht, ein Kurzschluss.',
      },
    },
  ];
  return {
    id: 'closed',
    kind: 'A6',
    title: { en: 'Does the load work?', de: 'Arbeitet die Last?' },
    question: {
      en: `In which circuit does the ${scenario.device.en.toLowerCase()} work?`,
      de: `In welcher Schaltung arbeitet die Last (${scenario.device.de})?`,
    },
    check: { type: 'choice', options: random.shuffle(options) },
    cards: ['circuit'],
    hints: [
      { text: { en: 'Follow the current with your finger from one pole of the source. Do you get back to the other?', de: 'Folge dem Strom mit dem Finger von einem Pol der Quelle. Kommst du zum anderen zurück?' } },
      { text: { en: 'It must pass through the load on the way, and nothing may bypass it.', de: 'Auf dem Weg muss er durch die Last, und nichts darf an ihr vorbeiführen.' }, card: 'circuit' },
      { text: { en: 'A wire across the load gives both its ends one potential.', de: 'Ein Draht über der Last gibt ihren beiden Enden ein Potenzial.' } },
    ],
    solution: { en: 'Only the closed loop through the load, with nothing beside it.', de: 'Nur der geschlossene Kreis durch die Last, ohne etwas daneben.' },
  };
}

export function makeCircuit(random: Random, given: string): Worksheet {
  void given;
  const scenario = random.pick(SCENARIOS);
  const { u, i } = drawValues(random, scenario);
  const say = writer({ u: volts(u), i: amperes(i) });
  const U = engine(volts(u));
  // The load's resistance is not given: the circuit holds it exactly, so the current comes out as measured.
  const circuit = loop(part({ id: SOURCE, kind: 'voltageSource', u: U }, { id: 'source' }), part({ id: DEVICE, kind: 'resistor', r: `\\frac{${U}}{${engine(amperes(i))}}` }, { id: 'device' }));
  const [source, device] = ['source', 'device'].map((id) => circuit.frames.find((f) => f.id === id)!);
  const load = { en: scenario.device.en.toLowerCase(), de: scenario.device.de };

  const zeroWire: Station = {
    id: 'wire',
    kind: 'A6',
    title: { en: 'Across a wire', de: 'An einem Draht' },
    question: { en: 'What voltage lies between the two ends of one of the wires?', de: 'Welche Spannung liegt zwischen den beiden Enden eines der Drähte?' },
    check: {
      type: 'choice',
      options: random.shuffle([
        { id: 'zero', text: { en: '$0\\,\\mathrm{V}$', de: '$0\\,\\mathrm{V}$' }, right: true },
        {
          id: 'full',
          text: say((v) => `$${v.u}$`, (v) => `$${v.u}$`),
          why: { en: 'That lies across the load. An ideal wire has the same potential at both ends.', de: 'Die liegt an der Last. Ein idealer Draht hat an beiden Enden dasselbe Potenzial.' },
        },
        {
          id: 'half',
          text: { en: 'Half the voltage of the source, one wire each way', de: 'Die halbe Spannung der Quelle, je Draht die Hälfte' },
          why: { en: 'The wires hold nothing back, so nothing drops across them: the voltage is shared only by what holds the current back.', de: 'Die Drähte hemmen nichts, also fällt an ihnen nichts ab: Die Spannung teilt sich nur auf das auf, was den Strom hemmt.' },
        },
        {
          id: 'length',
          text: { en: 'It depends on how long the wire is', de: 'Das hängt davon ab, wie lang der Draht ist' },
          why: { en: 'Not for an ideal wire: long or short, it has no resistance, and both ends one potential. (Real cables come later.)', de: 'Nicht bei einem idealen Draht: Lang oder kurz, er hat keinen Widerstand, und beide Enden ein Potenzial. (Echte Leitungen kommen später.)' },
        },
      ]),
    },
    cards: ['circuit'],
    hints: [
      { text: { en: 'A voltage is a difference of potential between two points.', de: 'Eine Spannung ist ein Potenzialunterschied zwischen zwei Punkten.' } },
      { text: { en: 'An ideal wire holds nothing back: what potential does its other end have?', de: 'Ein idealer Draht hemmt nichts: Welches Potenzial hat sein anderes Ende?' }, card: 'circuit' },
      { text: { en: 'The same: both ends belong to one node.', de: 'Dasselbe: Beide Enden gehören zu einem Knoten.' } },
    ],
    solution: { en: '$0\\,\\mathrm{V}$: both ends of an ideal wire are at the same potential.', de: '$0\\,\\mathrm{V}$: Beide Enden eines idealen Drahts haben dasselbe Potenzial.' },
  };

  const lampVoltage: Station = {
    id: 'voltage',
    kind: 'A10',
    title: { en: 'Voltage at the load $U_L$', de: 'Spannung an der Last $U_L$' },
    question: { en: `What voltage lies across the ${load.en}?`, de: `Welche Spannung liegt an der Last (${load.de})?` },
    check: { type: 'value', part: DEVICE, quantity: 'voltage' },
    placeholder: PLACEHOLDER.voltage,
    after: ['wire'],
    cards: ['circuit'],
    hints: [
      { text: { en: 'Which points are joined to which pole of the source, by wire alone?', de: 'Welche Punkte sind allein durch Draht mit welchem Pol der Quelle verbunden?' } },
      { text: { en: 'Each end of the load is at the potential of one pole: the wires take nothing away.', de: 'Jedes Ende der Last hat das Potenzial eines Pols: Die Drähte nehmen nichts weg.' }, card: 'circuit' },
      { text: { en: 'So the load gets the whole voltage of the source.', de: 'Also bekommt die Last die ganze Spannung der Quelle.' } },
    ],
    solution: { en: '$U_L = U$: the wires take no voltage.', de: '$U_L = U$: An den Drähten fällt keine Spannung ab.' },
  };

  const sourceCurrent: Station = {
    id: 'current',
    kind: 'A10',
    title: { en: 'Current through the source $I_Q$', de: 'Strom durch die Quelle $I_Q$' },
    question: { en: 'What current flows through the source itself?', de: 'Welcher Strom fließt durch die Quelle selbst?' },
    check: { type: 'value', part: SOURCE, quantity: 'current' },
    placeholder: PLACEHOLDER.current,
    cards: ['circuit'],
    hints: [
      { text: { en: 'Where could the current turn off on its way round?', de: 'Wohin könnte der Strom auf seinem Weg im Kreis abbiegen?' } },
      { text: { en: 'Nowhere: the loop has no branch, so the same current flows through every part.', de: 'Nirgendwohin: Der Kreis hat keinen Abzweig, also fließt durch jedes Teil derselbe Strom.' }, card: 'circuit' },
      { text: { en: 'The current measured in the line.', de: 'Der Strom, der in der Leitung gemessen wurde.' } },
    ],
    solution: { en: '$I_Q = I$: in a loop without branches the current is the same everywhere.', de: '$I_Q = I$: In einem Kreis ohne Abzweig ist der Strom überall gleich.' },
  };

  const open: Station = {
    id: 'open',
    kind: 'A6',
    title: { en: 'The loop is opened', de: 'Der Kreis wird geöffnet' },
    question: { en: 'The loop is opened at one place. What is true now?', de: 'Der Kreis wird an einer Stelle geöffnet. Was gilt jetzt?' },
    check: {
      type: 'choice',
      options: random.shuffle([
        {
          id: 'gap',
          text: say(
            (v) => `No current flows; the whole $${v.u}$ lies across the gap, none across the ${load.en}.`,
            (v) => `Es fließt kein Strom; die ganzen $${v.u}$ liegen an der Unterbrechung, an der Last keine.`,
          ),
          right: true,
        },
        {
          id: 'lamp',
          text: say((v) => `No current flows; the ${load.en} still has $${v.u}$ across it.`, (v) => `Es fließt kein Strom; an der Last liegen weiter $${v.u}$.`),
          why: {
            en: 'Without current the load holds nothing back: both its ends take the potential of the same pole. The difference now lies across the gap.',
            de: 'Ohne Strom fällt an der Last nichts ab: Beide Enden haben das Potenzial desselben Pols. Der Unterschied liegt jetzt an der Unterbrechung.',
          },
        },
        {
          id: 'nothing',
          text: { en: 'No current flows, and there is no voltage anywhere.', de: 'Es fließt kein Strom, und nirgends liegt eine Spannung.' },
          why: { en: 'The source still keeps its poles apart: its voltage lies across the gap, as a voltmeter there shows.', de: 'Die Quelle hält ihre Pole weiter auseinander: Ihre Spannung liegt an der Unterbrechung, wie ein Spannungsmesser dort zeigt.' },
        },
        {
          id: 'up-to',
          text: { en: 'Current still flows as far as the gap.', de: 'Bis zur Unterbrechung fließt noch Strom.' },
          why: { en: 'Current flows only round a closed loop: opened at one place, it stops everywhere at once.', de: 'Strom fließt nur im geschlossenen Kreis: An einer Stelle geöffnet, hört er überall zugleich auf.' },
        },
      ]),
    },
    after: ['voltage'],
    cards: ['circuit'],
    hints: [
      { text: { en: 'Can any current flow round an open loop?', de: 'Kann in einem offenen Kreis Strom fließen?' } },
      { text: { en: 'No current: the load holds nothing back, so its ends are at the potential of one pole.', de: 'Kein Strom: An der Last fällt nichts ab, ihre Enden haben das Potenzial eines Pols.' }, card: 'circuit' },
      { text: { en: 'The two sides of the gap are joined to the two poles.', de: 'Die beiden Seiten der Unterbrechung hängen an den beiden Polen.' } },
    ],
    solution: { en: 'No current; the voltage of the source lies across the gap.', de: 'Kein Strom; die Spannung der Quelle liegt an der Unterbrechung.' },
  };

  const short: Station = {
    id: 'short',
    kind: 'A6',
    title: { en: 'A wire across the load', de: 'Ein Draht über der Last' },
    question: { en: 'A bare wire touches both ends of the load. What happens?', de: 'Ein blanker Draht berührt beide Enden der Last. Was passiert?' },
    check: {
      type: 'choice',
      options: random.shuffle([
        {
          id: 'short',
          text: { en: 'The load gets no voltage and stops; a large current flows through the wire and the source: a short circuit.', de: 'Die Last bekommt keine Spannung und geht aus; durch Draht und Quelle fließt ein großer Strom: ein Kurzschluss.' },
          right: true,
        },
        {
          id: 'brighter',
          text: { en: 'The load works harder, since it now gets current by two ways.', de: 'Die Last arbeitet stärker, weil sie jetzt auf zwei Wegen Strom bekommt.' },
          why: { en: 'The wire joins both ends of the load: one potential, no voltage across the load, so no current through it.', de: 'Der Draht verbindet beide Enden der Last: ein Potenzial, keine Spannung an der Last, also kein Strom durch sie.' },
        },
        {
          id: 'same',
          text: { en: 'Nothing changes: the wire has no voltage across it.', de: 'Nichts ändert sich: Am Draht liegt keine Spannung.' },
          why: { en: 'Right, no voltage across the wire, and so none across the load beside it: the load stops.', de: 'Richtig, am Draht liegt keine Spannung, und darum auch keine an der Last daneben: Sie geht aus.' },
        },
        {
          id: 'none',
          text: { en: 'No current flows any more.', de: 'Es fließt kein Strom mehr.' },
          why: { en: 'The loop is still closed, through the wire; with nothing to hold it back, more current flows than before.', de: 'Der Kreis ist weiter geschlossen, durch den Draht; ohne etwas, das ihn hemmt, fließt mehr Strom als vorher.' },
        },
      ]),
    },
    after: ['voltage'],
    cards: ['circuit'],
    hints: [
      { text: { en: 'What potential do the two ends of the load have now?', de: 'Welches Potenzial haben die beiden Enden der Last jetzt?' } },
      { text: { en: 'The same: a wire joins them. So what voltage lies across the load?', de: 'Dasselbe: Ein Draht verbindet sie. Welche Spannung liegt dann an der Last?' }, card: 'circuit' },
      { text: { en: 'And what holds the current back now, on its way round?', de: 'Und was hemmt den Strom jetzt noch, auf seinem Weg im Kreis?' } },
    ],
    solution: { en: 'A short circuit: no voltage across the load, a large current through the wire; a fuse is there for this.', de: 'Ein Kurzschluss: keine Spannung an der Last, ein großer Strom durch den Draht; dafür gibt es die Sicherung.' },
  };

  return {
    id: 'circuit',
    family: 'B0',
    title: { en: 'The circuit', de: 'Der Stromkreis' },
    intro: INTRO,
    scenario: say(
      (v) => `${scenario.setting.en} The source gives $${v.u}$; an ammeter in the line reads $${v.i}$. Take the wires as ideal.`,
      (v) => `${scenario.setting.de} Die Quelle liefert $${v.u}$; ein Strommesser in der Leitung zeigt $${v.i}$. Die Drähte gelten als ideal.`,
    ),
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      // The load is known by what it takes, not by a value of its own.
      open: [DEVICE],
      frames: [
        { ...source, label: scenario.source },
        { ...device, label: scenario.device },
      ],
      frameCards: { source: 'quantities', device: 'circuit' },
      caption: CAPTION,
    },
    parts: [
      {
        title: { en: 'a) Given and asked', de: 'a) Gegeben und gesucht' },
        task: { en: 'Name what is given and what is asked, with symbols.', de: 'Benennen Sie Gegebenes und Gesuchtes mit Formelzeichen.' },
        stations: [
          givenStation([
            { id: 'U', symbol: 'U', value: say((v) => v.u, (v) => v.u) },
            { id: 'I', symbol: 'I', value: say((v) => v.i, (v) => v.i) },
          ]),
          askedStation(
            [
              { id: 'UL', symbol: 'U_L' },
              { id: 'IQ', symbol: 'I_Q' },
            ],
            ['given'],
          ),
        ],
      },
      {
        title: { en: 'b) The closed loop', de: 'b) Der geschlossene Kreis' },
        task: { en: 'Give the voltage across the load and the current through the source.', de: 'Geben Sie die Spannung an der Last und den Strom durch die Quelle an.' },
        stations: [closedStation(random, U, scenario), zeroWire, lampVoltage, sourceCurrent],
      },
      {
        title: { en: 'c) Open and short', de: 'c) Offen und kurzgeschlossen' },
        stations: [open, short],
      },
    ],
    further: [
      {
        id: 'meters',
        kind: 'A22',
        title: { en: 'Measuring', de: 'Messen' },
        question: { en: 'How are the two meters put in, to measure the voltage across the load and the current through it?', de: 'Wie werden die beiden Messgeräte eingesetzt, um die Spannung an der Last und den Strom durch sie zu messen?' },
        check: {
          type: 'choice',
          options: random.shuffle([
            {
              id: 'right',
              text: { en: 'The voltmeter beside the load, to its two ends; the ammeter into the line, so the current flows through it.', de: 'Den Spannungsmesser neben die Last, an ihre beiden Enden; den Strommesser in die Leitung, sodass der Strom durch ihn fließt.' },
              right: true,
            },
            {
              id: 'swapped',
              text: { en: 'The ammeter beside the load; the voltmeter into the line.', de: 'Den Strommesser neben die Last; den Spannungsmesser in die Leitung.' },
              why: {
                en: 'An ammeter has almost no resistance: beside the load it is a short circuit. A voltmeter in the line lets almost no current through.',
                de: 'Ein Strommesser hat fast keinen Widerstand: Neben der Last ist er ein Kurzschluss. Ein Spannungsmesser in der Leitung lässt kaum Strom durch.',
              },
            },
            {
              id: 'both-line',
              text: { en: 'Both into the line, one after the other.', de: 'Beide in die Leitung, hintereinander.' },
              why: { en: 'A voltage lies between two points: the voltmeter must touch both ends of the load.', de: 'Eine Spannung liegt zwischen zwei Punkten: Der Spannungsmesser muss beide Enden der Last berühren.' },
            },
            {
              id: 'wire',
              text: { en: 'The voltmeter to the two ends of a wire.', de: 'Den Spannungsmesser an die beiden Enden eines Drahts.' },
              why: { en: 'Both ends of a wire are at one potential: it reads $0\\,\\mathrm{V}$.', de: 'Beide Enden eines Drahts haben ein Potenzial: Er zeigt $0\\,\\mathrm{V}$.' },
            },
          ]),
        },
        after: ['voltage', 'current'],
        cards: ['circuit'],
        hints: [
          { text: { en: 'A voltage lies between two points; a current flows through something.', de: 'Eine Spannung liegt zwischen zwei Punkten; ein Strom fließt durch etwas hindurch.' } },
          { text: { en: 'So the voltmeter goes to both ends of the load, and the current must pass through the ammeter.', de: 'Also kommt der Spannungsmesser an beide Enden der Last, und der Strom muss durch den Strommesser.' }, card: 'circuit' },
          { text: { en: 'Voltmeter in parallel, ammeter in series.', de: 'Spannungsmesser parallel, Strommesser in Reihe.' } },
        ],
        solution: { en: 'Voltmeter in parallel to the load, ammeter in series in the line.', de: 'Spannungsmesser parallel zur Last, Strommesser in Reihe in der Leitung.' },
      },
    ],
    cards: [CIRCUIT_CARD, QUANTITIES],
  };
}

export const CIRCUIT: WorksheetGenerator = {
  id: 'circuit',
  family: 'B0',
  title: { en: 'The circuit', de: 'Der Stromkreis' },
  summary: { en: 'Closed and open loop, the ideal wire and its one potential, the short circuit.', de: 'Geschlossener und offener Kreis, der ideale Draht und sein Potenzial, der Kurzschluss.' },
  given: GIVEN,
  make: makeCircuit,
};
