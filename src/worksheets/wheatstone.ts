import { bridge, part } from '../generate/circuit';
import type { Random } from '../generate/random';
import { drawUntil, E12, engine, isNice, ohms, resistor, significant, stepped, volts } from '../generate/values';
import type { Localized } from '../texts';
import type { InfoCard, Station, Variant, Worksheet, WorksheetGenerator } from '../worksheet/model';
import { OHM, QUANTITIES, SERIES_CARD } from './cards';
import { askedStation, givenStation, INTRO, ownStation, PLACEHOLDER } from './common';
import { exploreStation, sliderStep } from './building';
import { writer } from './text';

/**
 * B11 Wheatstone bridge: two voltage dividers side by side on one supply, a sensor in one of them.
 * The voltage between their midpoints, the bridge voltage, is zero when the bridge is balanced and
 * tells how far the sensor is off. The task measures that voltage, or, as the bridge is meant to
 * be used, gives the reading of $R_2$ at balance and asks for the unknown $R_4$.
 */

interface Scenario {
  id: string;
  setting: Localized;
  sensor: Localized;
  /** The sensor as a sentence names it, with its article. */
  sensorName: Localized;
  /** What changes the sensor, and the word for "rises" in a tendency question. */
  cause: Localized;
  /** The supply, volts, in steps. */
  u: [number, number, number];
  /** The other resistors (R1, R2 adjustable, R3) and the sensor's resistance, drawn together. */
  draw(random: Random): { fixed: [number, number, number]; sensor: number; changed: number; state: Localized };
}

/** A resistance as the engine and the text write it, to three decimals at most. */
const exact = (x: number) => Number(x.toFixed(3));

export const SCENARIOS: Scenario[] = [
  {
    id: 'strain-gauge',
    setting: {
      en: 'A strain gauge is glued to a crane hook. It sits in a bridge with two fixed resistors of its own size and an adjustable $R_2$; a load stretches it, and its resistance rises a little.',
      de: 'Auf einen Kranhaken ist ein Dehnungsmessstreifen geklebt. Er sitzt mit zwei festen Widerständen seiner Größe und einem einstellbaren $R_2$ in einer Brücke; eine Last dehnt ihn, sein Widerstand steigt ein wenig.',
    },
    sensor: { en: 'Strain gauge', de: 'Dehnungsmessstreifen' },
    sensorName: { en: 'the strain gauge', de: 'der Dehnungsmessstreifen' },
    cause: { en: 'the load grows', de: 'die Last wächst' },
    u: [5, 10, 1],
    draw(random) {
      const r = random.pick([120, 350, 1000]);
      // Gauge factor 2, a strain of 0.1 ‰ to 1 ‰.
      const strain = stepped(random, 0.0001, 0.001, 0.0001);
      const sensor = exact(r * (1 + 2 * strain));
      return {
        fixed: [r, r, r],
        sensor,
        changed: exact(r * (1 + 4 * strain)),
        state: { en: `Under the load its resistance is $R_4 = ${String(sensor)}\\,\\Omega$.`, de: `Unter der Last hat er $R_4 = ${String(sensor).replace('.', '{,}')}\\,\\Omega$.` },
      };
    },
  },
  {
    id: 'pt100',
    setting: {
      en: 'A Pt100 platinum sensor measures the water temperature of a heating system. It sits in a bridge with two fixed resistors of $100\\,\\Omega$ and an adjustable $R_2$; its resistance rises by $0.385\\,\\Omega$ per kelvin.',
      de: 'Ein Platinsensor Pt100 misst die Wassertemperatur einer Heizung. Er sitzt mit zwei festen Widerständen von $100\\,\\Omega$ und einem einstellbaren $R_2$ in einer Brücke; sein Widerstand steigt um $0{,}385\\,\\Omega$ je Kelvin.',
    },
    sensor: { en: 'Pt100', de: 'Pt100' },
    sensorName: { en: 'the Pt100', de: 'der Pt100' },
    cause: { en: 'the water gets warmer', de: 'das Wasser wärmer wird' },
    u: [2, 5, 1],
    draw(random) {
      const t = random.int(20, 90);
      const sensor = exact(100 + 0.385 * t);
      return {
        fixed: [100, 100, 100],
        sensor,
        changed: exact(100 + 0.385 * (t + 10)),
        state: { en: `At $${t}\\,^\\circ\\mathrm{C}$ it has $R_4 = ${String(sensor)}\\,\\Omega$.`, de: `Bei $${t}\\,^\\circ\\mathrm{C}$ hat er $R_4 = ${String(sensor).replace('.', '{,}')}\\,\\Omega$.` },
      };
    },
  },
  {
    id: 'ldr',
    setting: {
      en: 'A street lamp switches on at dusk: a light-dependent resistor (LDR) sits in a bridge, whose voltage a comparator watches. In the dark the LDR’s resistance rises; the adjustable $R_2$ sets the light level at which it switches.',
      de: 'Eine Straßenlaterne schaltet in der Dämmerung ein: Ein Fotowiderstand (LDR) sitzt in einer Brücke, deren Spannung ein Komparator überwacht. Im Dunkeln steigt der Widerstand des LDR; mit dem einstellbaren $R_2$ wird die Helligkeit eingestellt, bei der sie schaltet.',
    },
    sensor: { en: 'LDR', de: 'LDR' },
    sensorName: { en: 'the LDR', de: 'der LDR' },
    cause: { en: 'it gets darker', de: 'es dunkler wird' },
    u: [5, 12, 1],
    draw(random) {
      const fixed = resistor(random, 1000, 10000, E12);
      const sensor = resistor(random, 1000, 10000, E12);
      return {
        fixed: [fixed, fixed, fixed],
        sensor,
        changed: sensor * 2,
        state: writer({ r: ohms(sensor) })((v) => `Right now it has $R_4 = ${v.r}$.`, (v) => `Gerade hat er $R_4 = ${v.r}$.`),
      };
    },
  },
  {
    id: 'test',
    setting: {
      en: 'In the lab a resistor is checked in a Wheatstone bridge: two fixed resistors on the left, an adjustable decade resistor and the resistor under test on the right.',
      de: 'Im Labor wird ein Widerstand in einer Wheatstone-Brücke geprüft: links zwei feste Widerstände, rechts ein einstellbarer Dekadenwiderstand und der Prüfling.',
    },
    sensor: { en: 'Resistor under test', de: 'Prüfling' },
    sensorName: { en: 'the resistor under test', de: 'der Prüfling' },
    cause: { en: 'it warms up', de: 'er sich erwärmt' },
    u: [5, 12, 1],
    draw(random) {
      const r1 = resistor(random, 100, 1000, E12);
      const r3 = resistor(random, 100, 1000, E12);
      const r2 = resistor(random, 100, 1000, E12);
      const sensor = resistor(random, 100, 1000, E12);
      return {
        fixed: [r1, r2, r3],
        sensor,
        changed: exact(sensor * 1.1),
        state: writer({ r: ohms(sensor) })((v) => `The resistor under test is marked $R_4 = ${v.r}$.`, (v) => `Der Prüfling trägt die Aufschrift $R_4 = ${v.r}$.`),
      };
    },
  },
];

/** What the task gives: all four resistors (the bridge voltage asked), or the bridge balanced with $R_2$ read off ($R_4$ asked). */
export const GIVEN: Variant[] = [
  { id: 'measure', label: { en: 'All four resistors', de: 'Alle vier Widerstände' } },
  { id: 'balance', label: { en: 'Balanced: R₂ read off', de: 'Abgeglichen: R₂ abgelesen' } },
];

export const SOURCE = 'U';

export interface Drawn {
  u: number;
  /** Top left, top right, bottom left: R1, R2, R3; the sensor R4 bottom right. */
  r1: number;
  r2: number;
  r3: number;
  r4: number;
  /** The sensor's resistance after the change of the tendency question. */
  changed: number;
  state: Localized;
  /** The bridge voltage, volts, left middle against right middle. */
  ud: number;
}

export function drawBridge(random: Random, scenario: Scenario): Drawn {
  return drawUntil(
    () => {
      const u = stepped(random, ...scenario.u);
      const { fixed, sensor, changed, state } = scenario.draw(random);
      const [r1, r2, r3] = fixed;
      const ud = u * (r3 / (r1 + r3) - sensor / (r2 + sensor));
      return { u, r1, r2, r3, r4: sensor, changed, state, ud };
    },
    // Out of balance, so there is a voltage to measure.
    (d) => Math.abs(d.ud) > 1e-4 * d.u,
  );
}

/**
 * The bridge of a task: as drawn for `measure`; for `balance` with $R_2$ set where the bridge is
 * balanced, a reading of six digits at most, as a decade resistor shows it.
 */
export function bridgeFor(random: Random, scenario: Scenario, given: string): Drawn {
  if (given !== 'balance') return drawBridge(random, scenario);
  const drawn = drawUntil(
    () => drawBridge(random, scenario),
    (d) => isNice((d.r1 * d.r4) / d.r3, 6),
  );
  return { ...drawn, r2: significant((drawn.r1 * drawn.r4) / drawn.r3, 6), ud: 0 };
}

const r = (value: number) => engine(ohms(value));

/** The bridge voltage as the engine works it out, from the drawn values. */
export const bridgeVoltage = (d: Drawn) =>
  `${engine(volts(d.u))}\\cdot\\left(\\frac{${r(d.r3)}}{${r(d.r1)}+${r(d.r3)}}-\\frac{${r(d.r4)}}{${r(d.r2)}+${r(d.r4)}}\\right)`;

/** The value of R2 that balances the bridge: R1 R4 / R3. */
export const balancingValue = (d: Drawn) => `\\frac{${r(d.r1)}\\cdot ${r(d.r4)}}{${r(d.r3)}}`;

const both = (text: string): Localized => ({ en: text, de: text });

export function makeWheatstone(random: Random, given: string): Worksheet {
  const scenario = random.pick(SCENARIOS);
  const balance = given === 'balance';
  const drawn = bridgeFor(random, scenario, given);
  const supply = part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(drawn.u)) });
  const resistorOf = (id: string, value: number) => part({ id, kind: 'resistor', r: r(value) });
  const circuit = bridge(
    supply,
    {
      topLeft: resistorOf('R1', drawn.r1),
      bottomLeft: resistorOf('R3', drawn.r3),
      topRight: resistorOf('R2', drawn.r2),
      bottomRight: part({ id: 'R4', kind: 'resistor', r: r(drawn.r4) }, { id: 'sensor' }),
    },
    null,
  );
  const say = writer({ u: volts(drawn.u), r1: ohms(drawn.r1), r2: ohms(drawn.r2), r3: ohms(drawn.r3) });
  const values = balance
    ? say(
        (v) => `The bridge is fed with $U = ${v.u}$; $R_1 = ${v.r1}$, $R_3 = ${v.r3}$. $R_2$ is turned until the meter between the two midpoints shows nothing: at $R_2 = ${v.r2}$.`,
        (v) => `Die Brücke wird mit $U = ${v.u}$ gespeist; $R_1 = ${v.r1}$, $R_3 = ${v.r3}$. $R_2$ wird verstellt, bis das Messgerät zwischen den beiden Mittelpunkten nichts mehr anzeigt: bei $R_2 = ${v.r2}$.`,
      )
    : say(
        (v) => `The bridge is fed with $U = ${v.u}$; $R_1 = ${v.r1}$, $R_2 = ${v.r2}$, $R_3 = ${v.r3}$.`,
        (v) => `Die Brücke wird mit $U = ${v.u}$ gespeist; $R_1 = ${v.r1}$, $R_2 = ${v.r2}$, $R_3 = ${v.r3}$.`,
      );
  // At balance the sensor's value is what is asked; the text does not give it.
  const text: Localized = balance
    ? { en: `${scenario.setting.en} ${values.en}`, de: `${scenario.setting.de} ${values.de}` }
    : { en: `${scenario.setting.en} ${values.en} ${drawn.state.en}`, de: `${scenario.setting.de} ${values.de} ${drawn.state.de}` };

  const calculations: Station[] = balance
    ? [
        {
          id: 'unknown',
          kind: 'A10',
          title: { en: 'The unknown $R_4$', de: 'Der unbekannte $R_4$' },
          question: {
            en: `The bridge is balanced. What resistance does ${scenario.sensorName.en} $R_4$ have?`,
            de: `Die Brücke ist abgeglichen. Welchen Widerstand hat ${scenario.sensorName.de} $R_4$?`,
          },
          check: { type: 'value', part: 'R4', quantity: 'resistance' },
          placeholder: PLACEHOLDER.resistance,
          cards: ['bridge'],
          hints: [
            { text: { en: 'What does it mean that the meter between the midpoints shows nothing?', de: 'Was bedeutet es, dass das Messgerät zwischen den Mittelpunkten nichts anzeigt?' } },
            { text: { en: 'Both midpoints are at the same potential: both dividers divide in the same ratio.', de: 'Beide Mittelpunkte liegen auf gleichem Potenzial: Beide Teiler teilen im selben Verhältnis.' }, card: 'bridge' },
            { text: both('$\\frac{R_1}{R_3} = \\frac{R_2}{R_4}$, solved for $R_4$.'), },
          ],
          solution: both('$R_4 = \\frac{R_2 R_3}{R_1}$'),
        },
      ]
    : [
        {
          id: 'left-middle',
          kind: 'A10',
          title: { en: 'Voltage across $R_3$', de: 'Spannung an $R_3$' },
          question: { en: 'What voltage is across $R_3$, the lower resistor of the left divider?', de: 'Welche Spannung liegt an $R_3$, dem unteren Widerstand des linken Teilers?' },
          check: { type: 'value', part: 'R3', quantity: 'voltage' },
          placeholder: PLACEHOLDER.voltage,
          cards: ['bridge', 'series'],
          hints: [
            { text: { en: 'The left arm is a voltage divider on its own.', de: 'Der linke Zweig ist für sich ein Spannungsteiler.' } },
            { text: { en: 'Its voltage splits in the ratio of the resistances.', de: 'Seine Spannung teilt sich im Verhältnis der Widerstände.' }, card: 'series' },
            { text: both('$U_3 = U \\cdot \\frac{R_3}{R_1 + R_3}$') },
          ],
          solution: both('$U_3 = U \\cdot \\frac{R_3}{R_1 + R_3}$'),
        },
        {
          id: 'bridge-voltage',
          kind: 'A10',
          title: { en: 'Bridge voltage', de: 'Brückenspannung' },
          question: { en: 'What voltage does a meter between the two midpoints show?', de: 'Welche Spannung zeigt ein Messgerät zwischen den beiden Mittelpunkten?' },
          check: { type: 'value', expected: bridgeVoltage(drawn), tolerance: 0.01 },
          placeholder: '12mV',
          after: ['left-middle'],
          cards: ['bridge'],
          hints: [
            { text: { en: 'Work out the right divider the same way.', de: 'Rechne den rechten Teiler genauso.' } },
            { text: { en: 'The meter shows the difference between the two lower voltages.', de: 'Das Messgerät zeigt den Unterschied der beiden unteren Spannungen.' }, card: 'bridge' },
            { text: both('$U_D = U \\left(\\frac{R_3}{R_1 + R_3} - \\frac{R_4}{R_2 + R_4}\\right)$') },
          ],
          solution: both('$U_D = U \\left(\\frac{R_3}{R_1 + R_3} - \\frac{R_4}{R_2 + R_4}\\right)$'),
        },
      ];

  const tendency: Station = {
    id: 'tendency',
    kind: 'A7',
    title: { en: 'When the sensor changes', de: 'Wenn sich der Sensor ändert' },
    question: {
      en: `$R_4$ rises as ${scenario.cause.en}. Does each quantity rise, fall or stay?`,
      de: `$R_4$ steigt, wenn ${scenario.cause.de}. Steigt, sinkt oder bleibt jede Größe?`,
    },
    check: {
      type: 'tendency',
      changes: [{ part: 'R4', set: { r: r(drawn.changed) } }],
      quantities: random.shuffle([
        { id: 'U4', symbol: 'U_4', part: 'R4', quantity: 'voltage' as const },
        { id: 'I4', symbol: 'I_4', part: 'R4', quantity: 'current' as const },
        { id: 'U3', symbol: 'U_3', part: 'R3', quantity: 'voltage' as const },
      ]),
    },
    after: [calculations[0].id],
    cards: ['bridge'],
    hints: [
      { text: { en: 'Which arm does the sensor sit in, and which arm does not notice it?', de: 'In welchem Zweig sitzt der Sensor, und welcher Zweig merkt nichts davon?' } },
      { text: { en: 'Each arm has the full supply voltage across it: the left one does not change at all.', de: 'An jedem Zweig liegt die volle Versorgungsspannung: Der linke ändert sich gar nicht.' }, card: 'bridge' },
      { text: { en: 'In the right arm a larger share of the voltage drops across a larger $R_4$, and less current flows.', de: 'Im rechten Zweig fällt an einem größeren $R_4$ ein größerer Anteil der Spannung ab, und es fließt weniger Strom.' } },
    ],
    solution: { en: 'The left arm stays as it is; in the right one $U_4$ rises and $I_4$ falls.', de: 'Der linke Zweig bleibt, wie er ist; im rechten steigt $U_4$, und $I_4$ sinkt.' },
  };

  // A balanced bridge shows no voltage that could sag: it is asked whether the balance holds.
  const sags = random.chance(0.5) && !balance;
  // The sub-tasks as on paper, each under its part.
  const tasks: Localized[] = [
    balance
      ? { en: 'Determine the resistance $R_4$ from the balanced bridge.', de: 'Bestimmen Sie aus dem Abgleich den Widerstand $R_4$.' }
      : { en: 'Calculate the voltage across $R_3$ and the bridge voltage.', de: 'Berechnen Sie die Spannung an $R_3$ und die Brückenspannung.' },
    { en: 'Say how the bridge reacts when the sensor changes.', de: 'Geben Sie an, wie die Brücke reagiert, wenn sich der Sensor ändert.' },
  ];
  const sheet: Worksheet = {
    id: 'wheatstone',
    family: 'B11',
    title: { en: 'Wheatstone bridge', de: 'Wheatstone-Brücke' },
    intro: INTRO,
    scenario: text,
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      // At balance the text does not give the sensor's value: drawn, it is left open.
      ...(balance ? { open: ['R4'] } : {}),
      frames: [{ ...circuit.frames.find((f) => f.id === 'sensor')!, label: scenario.sensor }],
      frameCards: { sensor: 'bridge' },
      caption: { en: 'Two dividers side by side: the bridge voltage lies between their midpoints.', de: 'Zwei Teiler nebeneinander: Die Brückenspannung liegt zwischen ihren Mittelpunkten.' },
    },
    parts: [
      {
        title: { en: 'a) Calculation', de: 'a) Berechnung' },
        task: tasks[0],
        stations: [
          givenStation([
            { id: 'U', symbol: 'U', value: say((v) => v.u, (v) => v.u) },
            { id: 'R1', symbol: 'R_1', value: say((v) => v.r1, (v) => v.r1) },
            { id: 'R2', symbol: 'R_2', value: say((v) => v.r2, (v) => v.r2) },
            { id: 'R3', symbol: 'R_3', value: say((v) => v.r3, (v) => v.r3) },
            // As the scenario writes the sensor's value; at balance it is what is asked.
            ...(balance
              ? []
              : [{ id: 'R4', symbol: 'R_4', value: { en: /R_4 = ([^$]+)\$/.exec(drawn.state.en)![1], de: /R_4 = ([^$]+)\$/.exec(drawn.state.de ?? drawn.state.en)![1] } }]),
          ]),
          askedStation(
            balance
              ? [{ id: 'R4', symbol: 'R_4' }]
              : [
                  { id: 'U3', symbol: 'U_3' },
                  { id: 'Ud', symbol: 'U_d', names: ['U_d', 'U_{\\mathrm{Br}}', 'U_B'] },
                ],
          ),
          ...calculations,
          ownStation([calculations[0].id]),
        ],
      },
      { title: { en: 'b) The sensor changes', de: 'b) Der Sensor ändert sich' }, task: tasks[1], stations: [tendency] },
    ],
    further: [
      {
        id: 'supply',
        kind: 'A22',
        title: { en: 'The supply sags', de: 'Die Versorgung sinkt' },
        question: sags
          ? { en: 'The supply voltage drops by a tenth. What happens to the bridge voltage?', de: 'Die Versorgungsspannung sinkt um ein Zehntel. Was passiert mit der Brückenspannung?' }
          : { en: 'Does the balance of a bridge depend on the supply voltage?', de: 'Hängt der Abgleich einer Brücke von der Versorgungsspannung ab?' },
        check: {
          type: 'choice',
          options: sags
            ? random.shuffle([
                { id: 'tenth', text: { en: 'It drops by a tenth too.', de: 'Sie sinkt auch um ein Zehntel.' }, right: true },
                {
                  id: 'same',
                  text: { en: 'It stays: the bridge compares only ratios.', de: 'Sie bleibt: Die Brücke vergleicht nur Verhältnisse.' },
                  why: { en: 'The balance point stays; but every voltage of the bridge, its difference too, is a share of the supply.', de: 'Der Abgleichpunkt bleibt; aber jede Spannung der Brücke, auch ihre Differenz, ist ein Anteil der Versorgung.' },
                },
                {
                  id: 'zero',
                  text: { en: 'It goes to zero.', de: 'Sie wird null.' },
                  why: { en: 'Only equal ratios make it zero; a smaller supply only makes it smaller.', de: 'Null wird sie nur bei gleichen Verhältnissen; eine kleinere Versorgung macht sie nur kleiner.' },
                },
              ])
            : random.shuffle([
                { id: 'no', text: { en: 'No: only the ratios of the resistors count.', de: 'Nein: Nur die Verhältnisse der Widerstände zählen.' }, right: true },
                {
                  id: 'yes',
                  text: { en: 'Yes: a larger voltage needs a larger $R_2$.', de: 'Ja: Eine größere Spannung braucht einen größeren $R_2$.' },
                  why: { en: 'Both dividers scale with the supply alike; their midpoints stay at the same potential.', de: 'Beide Teiler ändern sich mit der Versorgung gleich; ihre Mittelpunkte bleiben auf gleichem Potenzial.' },
                },
              ]),
        },
        after: [calculations[0].id],
        cards: ['bridge'],
        hints: [
          { text: { en: 'Write the bridge voltage as a formula. Where does $U$ appear?', de: 'Schreibe die Brückenspannung als Formel. Wo kommt $U$ vor?' } },
          { text: { en: 'As a factor in front of everything.', de: 'Als Faktor vor dem ganzen Ausdruck.' }, card: 'bridge' },
          { text: both('$U_D = U \\left(\\frac{R_3}{R_1 + R_3} - \\frac{R_4}{R_2 + R_4}\\right)$') },
        ],
        solution: sags
          ? { en: 'The bridge voltage is proportional to the supply: it drops by a tenth.', de: 'Die Brückenspannung ist proportional zur Versorgung: Sie sinkt um ein Zehntel.' }
          : { en: 'The balance needs only $R_1 R_4 = R_2 R_3$; the supply cancels out.', de: 'Der Abgleich braucht nur $R_1 R_4 = R_2 R_3$; die Versorgung kürzt sich heraus.' },
      },
    ],
    cards: [BRIDGE, SERIES_CARD, OHM, QUANTITIES],
  };
  // Balancing by hand, where the task has not done it already.
  if (!balance) sheet.parts.push({ title: { en: 'c) Balancing by hand', de: 'c) Von Hand abgleichen' }, stations: [exploreBridge(drawn, calculations[0].id)] });
  return sheet;
}

/**
 * A19: the adjustable $R_2$ on a slider, the bridge voltage plotted over it; where it crosses
 * zero, the bridge is balanced.
 */
function exploreBridge(drawn: Drawn, after: string): Station {
  const balanced = (drawn.r1 * drawn.r4) / drawn.r3;
  const scale = 10 ** Math.floor(Math.log10(balanced));
  const [min, max] = [Math.floor((0.5 * balanced) / scale) * scale, Math.ceil((1.5 * balanced) / scale) * scale].map((v) => Number(v.toPrecision(6)));
  const step = sliderStep(min, max);
  const left = drawn.r3 / (drawn.r1 + drawn.r3);
  const at = (x: number) => drawn.u * (left - drawn.r4 / (x + drawn.r4));
  const reach = Math.max(Math.abs(at(min)), Math.abs(at(max)));
  const height = Number((Math.ceil(reach / 10 ** Math.floor(Math.log10(reach)) * 2) / 2 * 10 ** Math.floor(Math.log10(reach))).toPrecision(6));
  const start = Math.min(max, Math.max(min, Number((Math.round(drawn.r2 / step) * step).toPrecision(6))));
  return exploreStation({
    id: 'explore',
    title: { en: 'Balance it by hand', de: 'Von Hand abgleichen' },
    question: {
      en: 'Turn the adjustable $R_2$ with the slider: the figure and the plot of the bridge voltage $U_D$ follow. At which $R_2$ is the bridge balanced?',
      de: 'Stelle den einstellbaren $R_2$ mit dem Schieberegler: Schaltbild und Diagramm der Brückenspannung $U_D$ folgen. Bei welchem $R_2$ ist die Brücke abgeglichen?',
    },
    slider: { part: 'R2', field: 'r', symbol: 'R_2', unit: '\\Omega', min, max, step, start },
    plot: {
      latex: `${drawn.u}\\cdot\\left(\\frac{${drawn.r3}}{${drawn.r1 + drawn.r3}} - \\frac{${drawn.r4}}{x + ${drawn.r4}}\\right)`,
      x: { symbol: 'R_2', unit: '\\Omega', min, max },
      y: { symbol: 'U_D', unit: 'V', min: -height, max: height },
    },
    check: { expected: balancingValue(drawn), tolerance: 0.02 },
    placeholder: PLACEHOLDER.resistance,
    after: [after],
    cards: ['bridge'],
    hints: [
      { text: { en: 'What does the meter between the midpoints show when the bridge is balanced?', de: 'Was zeigt das Messgerät zwischen den Mittelpunkten, wenn die Brücke abgeglichen ist?' } },
      { text: { en: 'Zero: find where the curve crosses the axis.', de: 'Null: Suche, wo die Kurve die Achse schneidet.' }, card: 'bridge' },
      { text: { en: 'Read $R_2$ there; it is $\\frac{R_1 R_4}{R_3}$.', de: 'Lies dort $R_2$ ab; es ist $\\frac{R_1 R_4}{R_3}$.' } },
    ],
    solution: { en: '$U_D = 0$ at $R_2 = \\frac{R_1 R_4}{R_3}$.', de: '$U_D = 0$ bei $R_2 = \\frac{R_1 R_4}{R_3}$.' },
  });
}

export const BRIDGE: InfoCard = {
  id: 'bridge',
  title: { en: 'Wheatstone bridge', de: 'Wheatstone-Brücke' },
  body: [
    {
      en: 'A bridge is two voltage dividers on the same supply. Between their midpoints lies the bridge voltage $U_D$: the difference of the two lower voltages.',
      de: 'Eine Brücke sind zwei Spannungsteiler an derselben Versorgung. Zwischen ihren Mittelpunkten liegt die Brückenspannung $U_D$: der Unterschied der beiden unteren Spannungen.',
    },
    {
      en: 'It is zero, the bridge balanced, when both dividers divide alike: $\\frac{R_1}{R_3} = \\frac{R_2}{R_4}$. That holds whatever the supply, which makes the bridge a precise way to compare resistances and to read small changes of a sensor.',
      de: 'Sie ist null, die Brücke abgeglichen, wenn beide Teiler gleich teilen: $\\frac{R_1}{R_3} = \\frac{R_2}{R_4}$. Das gilt bei jeder Versorgung; deshalb vergleicht die Brücke Widerstände genau und zeigt kleine Änderungen eines Sensors.',
    },
  ],
  formula: 'U_D = U \\left(\\frac{R_3}{R_1 + R_3} - \\frac{R_4}{R_2 + R_4}\\right) \\qquad R_1 R_4 = R_2 R_3',
  figure: {
    elements: bridge(
      part({ id: 'U', kind: 'voltageSource', u: '10V' }),
      {
        topLeft: part({ id: 'R1', kind: 'resistor', r: '1k\\Omega' }),
        bottomLeft: part({ id: 'R3', kind: 'resistor', r: '1k\\Omega' }),
        topRight: part({ id: 'R2', kind: 'resistor', r: '1k\\Omega' }),
        bottomRight: part({ id: 'R4', kind: 'resistor', r: '1.2k\\Omega' }),
      },
      null,
    ).elements,
  },
};

export const WHEATSTONE: WorksheetGenerator = {
  id: 'wheatstone',
  family: 'B11',
  title: { en: 'Wheatstone bridge', de: 'Wheatstone-Brücke' },
  summary: { en: 'A balanced bridge measures resistance precisely: find the unknown one.', de: 'Eine abgeglichene Brücke misst Widerstände genau: finde den unbekannten.' },
  given: GIVEN,
  make: makeWheatstone,
};

