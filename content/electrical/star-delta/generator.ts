import { bridge, part } from '@sdk/circuit';
import type { Random } from '@sdk/random';
import { drawn } from '@sdk/scenarios';
import { valueStation, worked } from '@sdk/builders';
import { amperes, drawUntil, engine, num, ohms, significant, tex, volts } from '@sdk/values';
import { both, writer, type Both } from '@sdk/text';
import { defineGenerator } from '@sdk/model';
import type { InfoCard, Named, Sheet, Station, Variant, WorkingStep } from '@sdk/model';
import { OHM, PARALLEL_CARD, QUANTITIES, SERIES_CARD } from '../cards';
import { askedStation, givenStation, INTRO, ownStation, PLACEHOLDER, type Given } from '../common';
import { EQUIVALENT } from '../mixed/generator';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * B23 Star–delta: the bridge of five resistors, four in its arms and a fifth across its middle,
 * not balanced. No two of its resistors are in series or in parallel, so the reduction of B7
 * gets stuck; turning one of its two deltas (R1, R2, R5 at the top or R3, R4, R5 at the bottom)
 * into a star opens it up. The learner works out the star's three resistors, reduces the network
 * to the resistance the supply sees, and goes back for the current through R5.
 */

/** What the task gives: the supply's voltage, or the current a lab supply holds constant. */
export const GIVEN: Variant[] = [
  { id: 'voltage', label: { en: 'The supply voltage', de: 'Die Versorgungsspannung' } },
  { id: 'current', label: { en: 'A constant current', de: 'Ein konstanter Strom' } },
];

/** The id of the supply. */
export const SOURCE = 'U';

const IDS = ['R1', 'R2', 'R3', 'R4', 'R5'] as const;
type Id = (typeof IDS)[number];

/** The bridge drawn: its five resistances in ohms, the supply, and the delta to be turned. */
export interface Drawn {
  r: Record<Id, number>;
  /** The delta turned into a star: R1, R2, R5 at the top, or R3, R4, R5 at the bottom. */
  delta: 'top' | 'bottom';
  /** The resistance the supply sees, ohms. */
  total: number;
  u: number;
  i: number;
}

/** The resistance the supply sees: one delta turned into a star, then series and parallel. */
export function totalOf(r: Record<Id, number>): number {
  const sum = r.R1 + r.R2 + r.R5;
  const [a, b, c] = [(r.R1 * r.R2) / sum, (r.R1 * r.R5) / sum, (r.R2 * r.R5) / sum];
  const left = b + r.R3;
  const right = c + r.R4;
  return a + (left * right) / (left + right);
}

export function drawBridge(random: Random, scenario: Scenario, given: string): Drawn {
  return drawUntil(
    (): Drawn => {
      const r = {
        R1: random.pick(scenario.arms),
        R2: random.pick(scenario.arms),
        R3: random.pick(scenario.arms),
        R4: random.pick(scenario.arms),
        R5: random.pick(scenario.middle),
      };
      return { r, delta: random.chance(0.5) ? 'top' : 'bottom', total: totalOf(r), u: drawn(random, scenario.voltage), i: drawn(random, scenario.current) };
    },
    (d) => {
      // Far enough from balance that a current flows through R5 worth asking for.
      const ratio = (d.r.R1 * d.r.R4) / (d.r.R2 * d.r.R3);
      const unbalanced = ratio > 1.4 || ratio < 1 / 1.4;
      // With the current given, a supply voltage of the scenario's size.
      const sized = given !== 'current' || (d.i * d.total >= scenario.voltage.from / 2 && d.i * d.total <= scenario.voltage.to * 1.5);
      return unbalanced && sized;
    },
  );
}

const r = (value: number) => engine(ohms(value));
const sub = (id: string) => `R_${id.slice(1)}`;

/**
 * The delta turned and its star: the three delta resistors, and for each corner of the star the
 * two delta resistors that meet there. The first corner is the outer one, at the supply's
 * terminal; then the left midpoint, then the right one.
 */
export function starOf(delta: Drawn['delta']) {
  const top = delta === 'top';
  const [left, right] = top ? (['R1', 'R2'] as const) : (['R3', 'R4'] as const);
  return {
    members: [left, right, 'R5'] as Id[],
    corners: [
      { meet: [left, right] as Id[], where: top ? { en: 'the plus terminal at the top', de: 'der Plusklemme oben' } : { en: 'the minus terminal at the bottom', de: 'der Minusklemme unten' } },
      { meet: [left, 'R5'] as Id[], where: { en: 'the left midpoint', de: 'dem linken Mittelpunkt' } },
      { meet: [right, 'R5'] as Id[], where: { en: 'the right midpoint', de: 'dem rechten Mittelpunkt' } },
    ],
    /** The resistors the conversion leaves as they are, left and right. */
    kept: (top ? ['R3', 'R4'] : ['R1', 'R2']) as Id[],
  };
}

/** A star resistor as the engine works it out: the product of the two delta resistors at its corner over the sum of all three. */
export const starValue = (d: Drawn, meet: Id[], members: Id[]) =>
  `\\frac{${r(d.r[meet[0]])}\\cdot ${r(d.r[meet[1]])}}{${members.map((id) => r(d.r[id])).join('+')}}`;

/** The value of R4 at which no current flows through R5: R2 R3 / R1. */
export const balancingValue = (d: Drawn) => `\\frac{${r(d.r.R2)}\\cdot ${r(d.r.R3)}}{${r(d.r.R1)}}`;

/**
 * The working of the bridge: the three star resistors, the two paths after the conversion, their
 * parallel and the outer star resistor in series; the supply; back to the kept resistor and across
 * $R_5$; without $R_5$; and the $R_4$ that balances the bridge.
 */
export function starDeltaWorking(d: Drawn, current: boolean) {
  const star = starOf(d.delta);
  const [ka, kb] = star.kept;
  const names: Record<string, string> = {
    U: 'U', I: 'I', Rges: 'R_{\\mathrm{ges}}', Ra: 'R_a', Rb: 'R_b', Rp: 'R_{\\mathrm{p}}', Up: 'U_{\\mathrm{p}}', I5: 'I_5', R4n: "R_4'", Rn: "R_{\\mathrm{ges}}'",
    R13: 'R_{13}', R24: 'R_{24}', Ib: `I_${kb.slice(1)}`, Ua: `U_${ka.slice(1)}`, Ub: `U_${kb.slice(1)}`, [`I${ka.slice(1)}`]: `I_${ka.slice(1)}`,
    ...Object.fromEntries(IDS.map((id) => [id, sub(id)])),
    ...Object.fromEntries([1, 2, 3].map((k) => [`RY${k}`, `R_{\\mathrm{Y}${k}}`])),
  };
  const line = (quantity: string, formula: string, values: Parameters<typeof worked>[2] = {}): WorkingStep => worked(quantity, formula, values, { names });
  const of = (...ids: Id[]) => Object.fromEntries(ids.map((id) => [id, ohms(d.r[id])]));
  const stars = star.corners.map((corner, k) =>
    line(`RY${k + 1}`, `\\frac{\\sym{${corner.meet[0]}} \\cdot \\sym{${corner.meet[1]}}}{${star.members.map((id) => `\\sym{${id}}`).join(' + ')}}`, of(...star.members)),
  );
  const equivalent = [
    ...stars,
    line('Ra', `\\sym{RY2} + \\sym{${ka}}`, of(ka)),
    line('Rb', `\\sym{RY3} + \\sym{${kb}}`, of(kb)),
    line('Rp', '\\frac{\\sym{Ra} \\cdot \\sym{Rb}}{\\sym{Ra} + \\sym{Rb}}'),
    line('Rges', '\\sym{RY1} + \\sym{Rp}'),
  ];
  const given = current ? { I: amperes(d.i) } : { U: volts(d.u) };
  const supply = [...equivalent, current ? line('U', '\\sym{Rges} \\cdot \\sym{I}', given) : line('I', '\\frac{\\sym{U}}{\\sym{Rges}}', given)];
  const ia = `I${ka.slice(1)}`;
  const kept = [...supply, line('Up', '\\sym{U} - \\sym{I} \\cdot \\sym{RY1}', given), line(ia, '\\frac{\\sym{Up}}{\\sym{Ra}}')];
  // The voltage across R5 as the larger kept voltage less the smaller, so its current comes out positive.
  const t = d.r[star.members[0]] + d.r[star.members[1]] + d.r.R5;
  const [y2, y3] = [(d.r[star.members[0]] * d.r.R5) / t, (d.r[star.members[1]] * d.r.R5) / t];
  const [ua, ub] = [d.r[ka] / (y2 + d.r[ka]), d.r[kb] / (y3 + d.r[kb])];
  const bridge = [
    ...kept,
    line('Ib', '\\frac{\\sym{Up}}{\\sym{Rb}}'),
    line('Ua', `\\sym{${ka}} \\cdot \\sym{${ia}}`, of(ka)),
    line('Ub', `\\sym{${kb}} \\cdot \\sym{Ib}`, of(kb)),
    line('I5', ua >= ub ? '\\frac{\\sym{Ua} - \\sym{Ub}}{\\sym{R5}}' : '\\frac{\\sym{Ub} - \\sym{Ua}}{\\sym{R5}}', of('R5')),
  ];
  return {
    stars,
    equivalent,
    supply,
    kept,
    bridge,
    broken: [
      line('R13', '\\sym{R1} + \\sym{R3}', of('R1', 'R3')),
      line('R24', '\\sym{R2} + \\sym{R4}', of('R2', 'R4')),
      line('Rn', '\\frac{\\sym{R13} \\cdot \\sym{R24}}{\\sym{R13} + \\sym{R24}}'),
    ],
    balance: [line('R4n', '\\frac{\\sym{R2} \\cdot \\sym{R3}}{\\sym{R1}}', of('R1', 'R2', 'R3'))],
  };
}

export function circuitOf(d: Drawn, given: string) {
  const resistor = (id: Id) => part({ id, kind: 'resistor', r: r(d.r[id]) });
  const supply = part(given === 'current' ? { id: SOURCE, kind: 'currentSource', i: engine(amperes(d.i)) } : { id: SOURCE, kind: 'voltageSource', u: engine(volts(d.u)) });
  return bridge(supply, { topLeft: resistor('R1'), bottomLeft: resistor('R3'), topRight: resistor('R2'), bottomRight: resistor('R4') }, resistor('R5'));
}

export function makeStarDelta(random: Random, given: string, scenario: Scenario): Sheet {
  const d = drawBridge(random, scenario, given);
  const current = given === 'current';
  const circuit = circuitOf(d, given);
  const star = starOf(d.delta);
  const [members, corners, kept] = [star.members, star.corners, star.kept];
  const working = starDeltaWorking(d, current);
  const inBoth = (f: (language: 'en' | 'de') => string): Both => ({ en: f('en'), de: f('de') });
  const list = (language: 'en' | 'de') => IDS.map((id) => `$${sub(id)} = ${writer({ r: ohms(d.r[id]) })((v) => v.r, (v) => v.r)[language]}$`).join(', ');
  const supply = writer({ u: volts(d.u), i: amperes(d.i) })(
    (v) => (current ? `A lab supply holds the current at $I = ${v.i}$.` : `The supply gives $U = ${v.u}$.`),
    (v) => (current ? `Ein Labornetzteil hält den Strom konstant auf $I = ${v.i}$.` : `Die Versorgung liefert $U = ${v.u}$.`),
  );
  const text: Both = {
    en: `${scenario.setting.en} The resistors: ${list('en')}. ${supply.en}`,
    de: `${scenario.setting.de} Die Widerstände: ${list('de')}. ${supply.de}`,
  };
  const values: Given[] = [
    ...IDS.map((id) => ({ id, symbol: sub(id), value: inBoth((language) => tex(ohms(d.r[id]), language)) })),
    current ? { id: 'I', symbol: 'I', value: inBoth((language) => tex(amperes(d.i), language)) } : { id: 'U', symbol: 'U', value: inBoth((language) => tex(volts(d.u), language)) },
  ];
  const asked: Named[] = [
    { id: 'Rges', symbol: 'R_{\\mathrm{ges}}', names: ['R_{\\mathrm{ges}}', 'R_{\\mathrm{ers}}', 'R_g'] },
    current ? { id: 'U', symbol: 'U' } : { id: 'I', symbol: 'I' },
    { id: 'I5', symbol: 'I_5' },
  ];
  const deltaList = members.map((id) => `$${sub(id)}$`).join(', ');
  const top = d.delta === 'top';
  /** The ratios of the two arms, as the text of a wrong option writes them. */
  const ratio = (x: number, language: 'en' | 'de') => num(significant(x, 2), language);
  const [leftRatio, rightRatio] = [d.r.R1 / d.r.R3, d.r.R2 / d.r.R4];

  const why: Station = {
    id: 'why',
    kind: 'A6',
    title: { en: 'Why series and parallel get stuck', de: 'Warum Reihe und parallel nicht weiterkommen' },
    question: { en: 'Why can this network not be reduced by series and parallel steps alone?', de: 'Warum lässt sich dieses Netzwerk nicht allein mit Reihen- und Parallelschritten zusammenfassen?' },
    check: {
      type: 'choice',
      options: random.shuffle([
        {
          id: 'none',
          text: { en: 'No two resistors carry the same current, and no two hang between the same two nodes.', de: 'Keine zwei Widerstände führen denselben Strom, und keine zwei hängen zwischen denselben zwei Knoten.' },
          right: true,
        },
        {
          id: 'leave-out',
          text: { en: '$R_5$ carries no current and can simply be left out.', de: '$R_5$ führt keinen Strom und kann einfach weggelassen werden.' },
          why: inBoth((language) =>
            language === 'en'
              ? `Only a balanced bridge leaves $R_5$ without current, with $\\frac{R_1}{R_3} = \\frac{R_2}{R_4}$. Here $\\frac{R_1}{R_3} \\approx ${ratio(leftRatio, 'en')}$ but $\\frac{R_2}{R_4} \\approx ${ratio(rightRatio, 'en')}$.`
              : `Nur eine abgeglichene Brücke lässt $R_5$ stromlos, mit $\\frac{R_1}{R_3} = \\frac{R_2}{R_4}$. Hier ist $\\frac{R_1}{R_3} \\approx ${ratio(leftRatio, 'de')}$, aber $\\frac{R_2}{R_4} \\approx ${ratio(rightRatio, 'de')}$.`,
          ),
        },
        {
          id: 'series',
          text: { en: '$R_1$ and $R_3$ are in series, but too many to merge.', de: '$R_1$ und $R_3$ liegen in Reihe, aber es sind zu viele zum Zusammenfassen.' },
          why: { en: 'They are not in series: at the left midpoint between them $R_5$ branches off, so their currents differ.', de: 'Sie liegen nicht in Reihe: Am linken Mittelpunkt zwischen ihnen zweigt $R_5$ ab, ihre Ströme sind verschieden.' },
        },
        {
          id: 'parallel',
          text: { en: '$R_1$ and $R_2$ are in parallel, as both start at the plus terminal.', de: '$R_1$ und $R_2$ liegen parallel, weil beide an der Plusklemme beginnen.' },
          why: { en: 'Parallel needs both ends shared. Their other ends are the two midpoints, two different nodes.', de: 'Parallel heißt: beide Enden gemeinsam. Ihre anderen Enden sind die beiden Mittelpunkte, zwei verschiedene Knoten.' },
        },
      ]),
    },
    cards: ['equivalent', 'star-delta'],
    hints: [
      { text: { en: 'Try it: which two resistors would you merge first?', de: 'Probier es: Welche zwei Widerstände würdest du zuerst zusammenfassen?' } },
      { text: { en: 'In series means nothing branches off between them; in parallel means both ends are the same two nodes.', de: 'In Reihe heißt: Dazwischen zweigt nichts ab; parallel heißt: Beide Enden sind dieselben zwei Knoten.' }, card: 'equivalent' },
      { text: { en: 'Look at each midpoint: three resistors meet there.', de: 'Sieh dir jeden Mittelpunkt an: Dort treffen sich drei Widerstände.' }, card: 'star-delta' },
    ],
    solution: {
      en: 'Every node joins three branches; the network needs a star–delta conversion.',
      de: 'Jeder Knoten verbindet drei Zweige; das Netzwerk braucht eine Stern-Dreieck-Umwandlung.',
    },
  };

  // A10 for each resistor of the star, in the order of its corners.
  const starStations: Station[] = corners.map((corner, k) =>
    valueStation({
      id: `star-${k + 1}`,
      title: inBoth((language) => (language === 'en' ? `Star resistor $R_{\\mathrm{Y}${k + 1}}$` : `Sternwiderstand $R_{\\mathrm{Y}${k + 1}}$`)),
      question: inBoth((language) =>
        language === 'en'
          ? `The delta ${deltaList} becomes a star. What is its resistor $R_{\\mathrm{Y}${k + 1}}$ at ${corner.where.en}, where $${sub(corner.meet[0])}$ and $${sub(corner.meet[1])}$ meet?`
          : `Das Dreieck aus ${deltaList} wird zum Stern. Wie groß ist sein Widerstand $R_{\\mathrm{Y}${k + 1}}$ an ${corner.where.de}, wo sich $${sub(corner.meet[0])}$ und $${sub(corner.meet[1])}$ treffen?`,
      ),
      check: { expected: starValue(d, corner.meet, members) },
      placeholder: PLACEHOLDER.resistance,
      after: ['why'],
      cards: ['star-delta'],
      hints: [
        { en: 'Which two resistors of the delta touch this corner?', de: 'Welche zwei Widerstände des Dreiecks berühren diese Ecke?' },
        { text: { en: 'A star resistor is the product of the two delta resistors at its corner, over the sum of all three.', de: 'Ein Sternwiderstand ist das Produkt der beiden Dreieckswiderstände an seiner Ecke, geteilt durch die Summe aller drei.' }, card: 'star-delta' },
        both(`$R_{\\mathrm{Y}${k + 1}} = \\frac{${sub(corner.meet[0])} \\cdot ${sub(corner.meet[1])}}{${members.map(sub).join(' + ')}}$`),
      ],
      working: [working.stars[k]],
    }),
  );

  const reduce: Station = {
    id: 'reduce',
    kind: 'A16',
    title: { en: 'Reduce step by step', de: 'Schrittweise zusammenfassen' },
    question: {
      en: `Turn the delta of ${deltaList} into a star, then merge in series and in parallel until one resistance is left between the supply’s terminals.`,
      de: `Wandle das Dreieck aus ${deltaList} in einen Stern um, und fasse dann in Reihe und parallel zusammen, bis zwischen den Klemmen der Versorgung ein Widerstand übrig ist.`,
    },
    check: { type: 'reduce', source: SOURCE },
    after: starStations.map((s) => s.id),
    cards: ['star-delta', 'equivalent'],
    hints: [
      { text: { en: 'After the conversion, which resistors does the current from the supply pass one after the other?', de: 'Durch welche Widerstände fließt der Strom der Versorgung nach der Umwandlung nacheinander?' } },
      {
        text: top
          ? { en: 'The star resistor at the plus terminal carries the whole current; below it the network splits into a left and a right path.', de: 'Der Sternwiderstand an der Plusklemme führt den ganzen Strom; unter ihm teilt sich das Netzwerk in einen linken und einen rechten Weg.' }
          : { en: 'The star resistor at the minus terminal carries the whole current; above it the network splits into a left and a right path.', de: 'Der Sternwiderstand an der Minusklemme führt den ganzen Strom; über ihm teilt sich das Netzwerk in einen linken und einen rechten Weg.' },
        card: 'star-delta',
      },
      {
        text: top
          ? { en: 'Merge each path in series ($R_3$ with its star resistor, $R_4$ with its), the two paths in parallel, then that in series with the outer star resistor.', de: 'Fasse jeden Weg in Reihe zusammen ($R_3$ mit seinem Sternwiderstand, $R_4$ mit seinem), die beiden Wege parallel, dann das in Reihe mit dem äußeren Sternwiderstand.' }
          : { en: 'Merge each path in series ($R_1$ with its star resistor, $R_2$ with its), the two paths in parallel, then that in series with the outer star resistor.', de: 'Fasse jeden Weg in Reihe zusammen ($R_1$ mit seinem Sternwiderstand, $R_2$ mit seinem), die beiden Wege parallel, dann das in Reihe mit dem äußeren Sternwiderstand.' },
        card: 'equivalent',
      },
    ],
    solution: { en: 'Reduced, the network is:', de: 'Zusammengefasst ist das Netzwerk:' },
  };

  const [leftKept, rightKept] = kept.map(sub);
  const equivalent = valueStation({
    id: 'equivalent',
    title: { en: 'Equivalent resistance', de: 'Ersatzwiderstand' },
    question: { en: 'What resistance does the supply see?', de: 'Welchen Widerstand sieht die Versorgung?' },
    check: { between: SOURCE },
    placeholder: PLACEHOLDER.resistance,
    after: ['reduce'],
    cards: ['star-delta', 'equivalent'],
    hints: [
      { en: 'Go through your steps again, now with the star resistors’ values.', de: 'Geh deine Schritte noch einmal durch, jetzt mit den Werten der Sternwiderstände.' },
      { text: { en: 'In series the resistances add up; in parallel their reciprocals do.', de: 'In Reihe addieren sich die Widerstände, parallel ihre Kehrwerte.' }, card: 'equivalent' },
      both(
        `$R_{\\mathrm{ges}} = R_{\\mathrm{Y}1} + \\frac{(R_{\\mathrm{Y}2} + ${leftKept})(R_{\\mathrm{Y}3} + ${rightKept})}{R_{\\mathrm{Y}2} + ${leftKept} + R_{\\mathrm{Y}3} + ${rightKept}}$`,
      ),
    ],
    solution: { en: 'Step by step:', de: 'Schritt für Schritt:' },
    working: working.equivalent,
  });

  const supplyStation: Station = current
    ? valueStation({
        id: 'supply',
        title: { en: 'Voltage across the supply', de: 'Spannung an der Versorgung' },
        question: { en: 'What voltage must the lab supply be set to, to drive that current?', de: 'Welche Spannung stellt das Labornetzteil ein, um diesen Strom zu treiben?' },
        check: { part: SOURCE, quantity: 'voltage' },
        after: ['equivalent'],
        cards: ['ohm'],
        hints: [
          { en: 'For the supply the network is one resistance.', de: 'Für die Versorgung ist das Netzwerk ein einziger Widerstand.' },
          { text: { en: "Ohm's law for the whole network.", de: 'Das ohmsche Gesetz für das ganze Netzwerk.' }, card: 'ohm' },
          both('$U = R_{\\mathrm{ges}} \\cdot I$'),
        ],
        working: working.supply,
      })
    : valueStation({
        id: 'supply',
        title: { en: 'Total current', de: 'Gesamtstrom' },
        question: { en: 'What current does the supply deliver?', de: 'Welchen Strom liefert die Versorgung?' },
        check: { part: SOURCE, quantity: 'current' },
        after: ['equivalent'],
        cards: ['ohm'],
        hints: [
          { en: 'For the supply the network is one resistance.', de: 'Für die Versorgung ist das Netzwerk ein einziger Widerstand.' },
          { text: { en: "Ohm's law for the whole network.", de: 'Das ohmsche Gesetz für das ganze Netzwerk.' }, card: 'ohm' },
          both('$I = \\frac{U}{R_{\\mathrm{ges}}}$'),
        ],
        working: working.supply,
      });

  const keptStation = valueStation({
    id: 'kept',
    title: inBoth((language) => (language === 'en' ? `Current through $${leftKept}$` : `Strom durch $${leftKept}$`)),
    question: inBoth((language) =>
      language === 'en'
        ? `What current flows through $${leftKept}$? It is not part of the delta, so it carries the same current in the star network as in the real one.`
        : `Welcher Strom fließt durch $${leftKept}$? Er gehört nicht zum Dreieck, führt also im Sternnetzwerk denselben Strom wie im echten.`,
    ),
    check: { part: kept[0], quantity: 'current' },
    after: ['supply'],
    cards: ['star-delta', 'parallel'],
    hints: [
      { en: 'In the star network, which path does it sit in, and what voltage lies across that path?', de: 'In welchem Weg sitzt er im Sternnetzwerk, und welche Spannung liegt an diesem Weg?' },
      {
        text: {
          en: 'The two paths are in parallel: across them lies the supply’s voltage less what drops across the outer star resistor.',
          de: 'Die beiden Wege liegen parallel: An ihnen liegt die Spannung der Versorgung, abzüglich dessen, was am äußeren Sternwiderstand abfällt.',
        },
        card: 'parallel',
      },
      both(`$U_{\\mathrm{p}} = U - I \\cdot R_{\\mathrm{Y}1}$, $\\quad I_{${kept[0].slice(1)}} = \\frac{U_{\\mathrm{p}}}{R_{\\mathrm{Y}2} + ${leftKept}}$`),
    ],
    working: working.kept,
  });

  const [ka, kb] = kept.map((id) => id.slice(1));
  const bridgeStation = valueStation({
    id: 'bridge',
    title: { en: 'Current through $R_5$', de: 'Strom durch $R_5$' },
    question: { en: 'What current flows through $R_5$ across the middle?', de: 'Welcher Strom fließt durch $R_5$ in der Mitte?' },
    check: { part: 'R5', quantity: 'current' },
    after: ['kept'],
    cards: ['star-delta', 'ohm'],
    hints: [
      { en: '$R_5$ was turned into the star: back in the real network, what voltage lies across it?', de: '$R_5$ steckt im Stern: Welche Spannung liegt im echten Netzwerk an ihm?' },
      {
        text: {
          en: `It joins the two midpoints. $${leftKept}$ and $${rightKept}$ each run from one of them to the same terminal, so the voltage across $R_5$ is the difference of their voltages.`,
          de: `Er verbindet die beiden Mittelpunkte. $${leftKept}$ und $${rightKept}$ führen je von einem davon zur selben Klemme, also ist die Spannung an $R_5$ der Unterschied ihrer Spannungen.`,
        },
        card: 'ohm',
      },
      both(`$U_${ka} = R_${ka} I_${ka}$, $\\; U_${kb} = R_${kb} I_${kb}$, $\\quad I_5 = \\frac{|U_${ka} - U_${kb}|}{R_5}$`),
    ],
    working: working.bridge,
  });

  const tasks: Both[] = [
    { en: `Convert the delta of ${deltaList} into a star and give the equivalent resistance of the network.`, de: `Wandeln Sie das Dreieck aus ${deltaList} in einen Stern um, und geben Sie den Ersatzwiderstand des Netzwerks an.` },
    current
      ? { en: `Calculate the supply voltage, the current through $${leftKept}$ and the current through $R_5$.`, de: `Berechnen Sie die Versorgungsspannung, den Strom durch $${leftKept}$ und den Strom durch $R_5$.` }
      : { en: `Calculate the total current, the current through $${leftKept}$ and the current through $R_5$.`, de: `Berechnen Sie den Gesamtstrom, den Strom durch $${leftKept}$ und den Strom durch $R_5$.` },
  ];

  return {
    intro: INTRO,
    scenario: text,
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      frames: [],
      caption: { en: 'Four arms and $R_5$ across the middle: three resistors meet at every midpoint.', de: 'Vier Zweige und $R_5$ quer in der Mitte: An jedem Mittelpunkt treffen sich drei Widerstände.' },
    },
    parts: [
      { title: { en: 'a) Equivalent resistance', de: 'a) Ersatzwiderstand' }, task: tasks[0], stations: [givenStation(values), askedStation(asked), why, ...starStations, reduce, equivalent] },
      { title: { en: 'b) Currents', de: 'b) Ströme' }, task: tasks[1], stations: [supplyStation, keptStation, bridgeStation, ownStation(['supply'])] },
    ],
    further: [
      valueStation({
        id: 'broken',
        kind: 'A22',
        title: { en: '$R_5$ breaks', de: '$R_5$ geht kaputt' },
        question: { en: '$R_5$ breaks and no longer conducts. What resistance does the supply see now?', de: '$R_5$ geht kaputt und leitet nicht mehr. Welchen Widerstand sieht die Versorgung jetzt?' },
        check: { between: SOURCE, changes: [{ part: 'R5', remove: true }] },
        placeholder: PLACEHOLDER.resistance,
        after: ['equivalent'],
        cards: ['equivalent'],
        hints: [
          { en: 'Without $R_5$, is a star–delta conversion still needed?', de: 'Braucht es ohne $R_5$ noch eine Stern-Dreieck-Umwandlung?' },
          { text: { en: 'No: the left and right arms are each a series pair, and the two are in parallel.', de: 'Nein: Linker und rechter Zweig sind je eine Reihenschaltung, und beide liegen parallel.' }, card: 'equivalent' },
          both('$R = \\frac{(R_1 + R_3)(R_2 + R_4)}{R_1 + R_3 + R_2 + R_4}$'),
        ],
        solution: { en: 'Two series arms in parallel:', de: 'Zwei Reihenzweige parallel:' },
        working: working.broken,
      }),
      valueStation({
        id: 'balance',
        kind: 'A22',
        title: { en: 'No current through $R_5$', de: 'Kein Strom durch $R_5$' },
        question: { en: 'To which value would $R_4$ have to be changed for no current to flow through $R_5$?', de: 'Auf welchen Wert müsste man $R_4$ ändern, damit durch $R_5$ kein Strom fließt?' },
        check: { expected: balancingValue(d) },
        placeholder: PLACEHOLDER.resistance,
        after: ['bridge'],
        cards: ['star-delta'],
        hints: [
          { en: 'When does no current flow between the two midpoints?', de: 'Wann fließt zwischen den beiden Mittelpunkten kein Strom?' },
          { text: { en: 'When both midpoints are at the same potential: the bridge is balanced, both arms divide alike.', de: 'Wenn beide Mittelpunkte auf gleichem Potenzial liegen: Die Brücke ist abgeglichen, beide Zweige teilen gleich.' } },
          both('$\\frac{R_1}{R_3} = \\frac{R_2}{R_4} \\;\\Rightarrow\\; R_4 = \\frac{R_2 R_3}{R_1}$'),
        ],
        solution: { en: 'Balanced, $R_5$ carries nothing and could be left out:', de: 'Abgeglichen führt $R_5$ nichts und könnte wegfallen:' },
        working: working.balance,
      }),
    ],
    cards: [STAR_DELTA_CARD, EQUIVALENT, SERIES_CARD, PARALLEL_CARD, OHM, QUANTITIES],
  };
}

export const STAR_DELTA_CARD: InfoCard = {
  id: 'star-delta',
  title: { en: 'Star–delta conversion', de: 'Stern-Dreieck-Umwandlung' },
  body: [
    {
      en: 'Three resistors can be joined in two ways between three nodes: as a delta (Δ), one between each pair of nodes, or as a star (Y), one from each node to a common centre.',
      de: 'Drei Widerstände lassen sich auf zwei Arten zwischen drei Knoten schalten: als Dreieck (Δ), je einer zwischen zwei Knoten, oder als Stern (Y), je einer von jedem Knoten zu einem gemeinsamen Mittelpunkt.',
    },
    {
      en: 'For the rest of the network a delta and a star are the same when they show the same resistance between every pair of nodes. So one can replace the other, and a network where nothing is in series or parallel, such as a bridge with a resistor across its middle, opens up.',
      de: 'Für das übrige Netzwerk sind Dreieck und Stern gleich, wenn sie zwischen je zwei Knoten denselben Widerstand zeigen. Dann kann eins das andere ersetzen, und ein Netzwerk, in dem nichts in Reihe oder parallel liegt, etwa eine Brücke mit einem Widerstand quer in der Mitte, lässt sich zusammenfassen.',
    },
    {
      en: 'Delta to star: a star resistor is the product of the two delta resistors at its node over the sum of all three. Star to delta: a delta resistor is the sum of the two star resistors at its ends plus their product over the third.',
      de: 'Dreieck in Stern: Ein Sternwiderstand ist das Produkt der beiden Dreieckswiderstände an seinem Knoten, geteilt durch die Summe aller drei. Stern in Dreieck: Ein Dreieckswiderstand ist die Summe der beiden Sternwiderstände an seinen Enden plus ihr Produkt geteilt durch den dritten.',
    },
    {
      en: 'Resistors outside the converted delta keep their currents and voltages; for the ones inside, go back to the real network.',
      de: 'Widerstände außerhalb des umgewandelten Dreiecks behalten Strom und Spannung; für die im Dreieck geht man ins echte Netzwerk zurück.',
    },
  ],
  formula: 'R_{\\mathrm{a}} = \\frac{R_{\\mathrm{ab}} R_{\\mathrm{ca}}}{R_{\\mathrm{ab}} + R_{\\mathrm{bc}} + R_{\\mathrm{ca}}} \\qquad R_{\\mathrm{ab}} = R_{\\mathrm{a}} + R_{\\mathrm{b}} + \\frac{R_{\\mathrm{a}} R_{\\mathrm{b}}}{R_{\\mathrm{c}}}',
  more: [
    {
      en: 'Three equal resistors: a delta of $R$ is a star of $\\frac{R}{3}$, and a star of $R$ a delta of $3R$.',
      de: 'Drei gleiche Widerstände: Ein Dreieck aus $R$ ist ein Stern aus $\\frac{R}{3}$, und ein Stern aus $R$ ein Dreieck aus $3R$.',
    },
  ],
  example: {
    en: 'A delta of $R_{\\mathrm{ab}} = 100\\,\\Omega$, $R_{\\mathrm{bc}} = 200\\,\\Omega$, $R_{\\mathrm{ca}} = 300\\,\\Omega$: $R_{\\mathrm{a}} = \\frac{100 \\cdot 300}{600}\\,\\Omega = 50\\,\\Omega$.',
    de: 'Ein Dreieck aus $R_{\\mathrm{ab}} = 100\\,\\Omega$, $R_{\\mathrm{bc}} = 200\\,\\Omega$, $R_{\\mathrm{ca}} = 300\\,\\Omega$: $R_{\\mathrm{a}} = \\frac{100 \\cdot 300}{600}\\,\\Omega = 50\\,\\Omega$.',
  },
  figure: {
    elements: bridge(
      part({ id: 'U', kind: 'voltageSource', u: '10V' }),
      {
        topLeft: part({ id: 'R1', kind: 'resistor', r: '100\\Omega' }),
        bottomLeft: part({ id: 'R3', kind: 'resistor', r: '220\\Omega' }),
        topRight: part({ id: 'R2', kind: 'resistor', r: '150\\Omega' }),
        bottomRight: part({ id: 'R4', kind: 'resistor', r: '100\\Omega' }),
      },
      part({ id: 'R5', kind: 'resistor', r: '47\\Omega' }),
    ).elements,
  },
};

export const STAR_DELTA = defineGenerator({
  id: 'star-delta',
  family: 'B23',
  title: { en: 'Star–delta', de: 'Stern-Dreieck' },
  summary: { en: 'A bridge with a resistor across: turn a delta into a star and reduce it.', de: 'Eine Brücke mit Querwiderstand: ein Dreieck in einen Stern wandeln und zusammenfassen.' },
  given: GIVEN,
  scenarios: SCENARIOS,
  make: makeStarDelta,
});
