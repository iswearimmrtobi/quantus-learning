import { givenStation, hints, valueStation, worked, type Given } from '@sdk/builders';
import { defineGenerator, type Sheet, type Station, type Variant } from '@sdk/model';
import type { Random } from '@sdk/random';
import { drawn } from '@sdk/scenarios';
import { both, type Both, type Language } from '@sdk/text';
import { drawUntil, num } from '@sdk/values';
import { LINEAR, PROBE, SETUP } from '../cards';
import { askedX, INTRO } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * M1 Lineare Gleichungen: an everyday task, put into one linear equation in $x$, solved, and
 * checked by putting the solution back in. What is given goes to its symbol first; below level 3
 * the equation is chosen from three, from level 3 the learner sets it up.
 */

export const GIVEN: Variant[] = [{ id: 'any', label: { en: 'A task in words', de: 'Eine Textaufgabe' } }];

/** A value of the task: its symbol, the number, and how the text writes it. */
interface Value {
  /** The key the task's text and templates write it under, `{fee}`. */
  key: string;
  symbol: string;
  value: number;
  /** Its unit, LaTeX; for money what it is per (`\mathrm{min}`), or '' for an amount. */
  unit: string;
  money?: boolean;
}

/** An equation as written, both sides, with `{key}` for the values and `{x}` for the unknown. */
interface Template {
  left: string;
  right: string;
}

/** A wrong equation offered below level 3, and why it is wrong. */
interface Wrong extends Template {
  why: Both;
}

/** A task as its kind builds it: the values, the equation, the slips offered, and the way to $x$. */
interface Task {
  values: Value[];
  x: number;
  equation: Template;
  wrong: [Wrong, Wrong];
  /** $x$ alone, from the numbers: the approach. */
  solved: string;
  /** Both sides at `x`, as numbers. */
  sides(x: number): [number, number];
  /** The second hint on setting it up: how the text builds the amount up. */
  build: Both;
}

/** A number as an equation writes it: money with its cents, `18{,}45`, a whole amount without. */
function figure(value: Value | number, language: Language): string {
  if (typeof value === 'number') return num(value, language);
  if (!value.money || Number.isInteger(value.value)) return num(value.value, language);
  const fixed = value.value.toFixed(2);
  return language === 'de' ? fixed.replace('.', '{,}') : fixed;
}

/** A value as the text writes it, with its unit: `18{,}45\,\text{€}`, `0{,}09\,\tfrac{\text{€}}{\mathrm{min}}`, `12\,\mathrm{km}`. */
function written(value: Value, language: Language): string {
  const number = figure(value, language);
  if (!value.money) return `${number}\\,${value.unit}`;
  return value.unit ? `${number}\\,\\tfrac{\\text{€}}{${value.unit}}` : `${number}\\,\\text{€}`;
}

/** `template` with each `{key}` as `to` gives it. */
const fill = (template: string, to: (key: string) => string) => template.replace(/\{(\w+)\}/g, (_, key: string) => to(key));

/** The equation in symbols, `x` for the unknown. */
const inSymbols = (task: Task, t: Template) => {
  const symbol = (key: string) => (key === 'x' ? 'x' : task.values.find((v) => v.key === key)!.symbol);
  return `${fill(t.left, symbol)} = ${fill(t.right, symbol)}`;
};

/** A side in numbers, `x` written as `x` gives it. */
const side = (task: Task, template: string, language: Language, x = 'x') =>
  fill(template, (key) => (key === 'x' ? x : figure(task.values.find((v) => v.key === key)!, language)));

/** The equation in numbers. */
const inNumbers = (task: Task, t: Template, language: Language) => `${side(task, t.left, language)} = ${side(task, t.right, language)}`;

/** Whole cents. */
const cents = (euros: number) => Math.round(euros * 100);
const isCents = (euros: number) => Math.abs(euros * 100 - cents(euros)) < 1e-6;
/** Euros from cents, without the noise of binary fractions. */
const euros = (c: number) => Number((Math.round(c) / 100).toFixed(2));

/** The task a scenario of its kind sets, its values drawn from `random`. */
function taskOf(random: Random, scenario: Scenario): Task {
  const unit = scenario.unit;
  switch (scenario.kind) {
    case 'tariff': {
      const { fee, price, x } = drawUntil(
        () => ({ fee: drawn(random, scenario.fee), price: drawn(random, scenario.price), x: drawn(random, scenario.x) }),
        (d) => isCents(d.price * d.x),
      );
      const total = euros(cents(fee) + cents(price) * x);
      return {
        values: [
          { key: 'fee', symbol: 'K_0', value: fee, unit: '', money: true },
          { key: 'price', symbol: 'p', value: price, unit, money: true },
          { key: 'total', symbol: 'K', value: total, unit: '', money: true },
        ],
        x,
        equation: { left: '{fee} + {price} \\cdot {x}', right: '{total}' },
        wrong: [
          {
            left: '{fee} \\cdot {x} + {price}',
            right: '{total}',
            why: { en: 'The fee is paid once; the price is paid for each unit, so it is the one multiplied by $x$.', de: 'Die Gebühr wird einmal bezahlt; der Preis für jede Einheit, also wird er mit $x$ multipliziert.' },
          },
          {
            left: '{price} \\cdot {x}',
            right: '{total}',
            why: { en: 'The total holds the fixed fee as well.', de: 'Im Betrag steckt auch die feste Gebühr.' },
          },
        ],
        solved: '\\frac{{total} - {fee}}{{price}}',
        sides: (x) => [fee + price * x, total],
        build: { en: 'The total is the fee once, plus the price for each of the $x$ units.', de: 'Der Betrag ist die Gebühr einmal, plus der Preis für jede der $x$ Einheiten.' },
      };
    }
    case 'offers': {
      const priceA = drawn(random, scenario.priceA);
      const more = drawn(random, scenario.more);
      const feeB = drawn(random, scenario.feeB);
      const x = drawn(random, scenario.x);
      const priceB = euros(cents(priceA) + cents(more));
      const feeA = euros(cents(feeB) + cents(more) * x);
      return {
        values: [
          { key: 'feeA', symbol: 'K_A', value: feeA, unit: '', money: true },
          { key: 'priceA', symbol: 'p_A', value: priceA, unit, money: true },
          { key: 'feeB', symbol: 'K_B', value: feeB, unit: '', money: true },
          { key: 'priceB', symbol: 'p_B', value: priceB, unit, money: true },
        ],
        x,
        equation: { left: '{feeA} + {priceA} \\cdot {x}', right: '{feeB} + {priceB} \\cdot {x}' },
        wrong: [
          {
            left: '{feeA} + {priceB} \\cdot {x}',
            right: '{feeB} + {priceA} \\cdot {x}',
            why: { en: 'Each price per unit belongs with its own offer’s fee.', de: 'Jeder Preis pro Einheit gehört zur Gebühr seines eigenen Angebots.' },
          },
          {
            left: '{feeA} + {feeB}',
            right: '({priceA} + {priceB}) \\cdot {x}',
            why: { en: 'The two offers are set equal, not added up: each side is what one of them costs.', de: 'Die beiden Angebote werden gleichgesetzt, nicht addiert: Jede Seite ist, was eines von ihnen kostet.' },
          },
        ],
        solved: '\\frac{{feeA} - {feeB}}{{priceB} - {priceA}}',
        sides: (x) => [feeA + priceA * x, feeB + priceB * x],
        build: { en: 'Each offer costs its fee plus its price times $x$; where they cost the same, the two are equal.', de: 'Jedes Angebot kostet seine Gebühr plus seinen Preis mal $x$; wo sie gleich viel kosten, sind beide gleich.' },
      };
    }
    case 'mixing': {
      const { massA, priceA, priceB, x, priceMix } = drawUntil(
        () => {
          const d = { massA: drawn(random, scenario.massA), priceA: drawn(random, scenario.priceA), priceB: drawn(random, scenario.priceB), x: drawn(random, scenario.x) };
          return { ...d, priceMix: (d.priceA * d.massA + d.priceB * d.x) / (d.massA + d.x) };
        },
        (d) => d.priceB < d.priceA && isCents(d.priceMix),
      );
      return {
        values: [
          { key: 'massA', symbol: 'm_1', value: massA, unit: '\\mathrm{kg}' },
          { key: 'priceA', symbol: 'p_1', value: priceA, unit: '\\mathrm{kg}', money: true },
          { key: 'priceB', symbol: 'p_2', value: priceB, unit: '\\mathrm{kg}', money: true },
          { key: 'priceMix', symbol: 'p_M', value: euros(cents(priceMix)), unit: '\\mathrm{kg}', money: true },
        ],
        x,
        equation: { left: '{priceA} \\cdot {massA} + {priceB} \\cdot {x}', right: '{priceMix} \\cdot ({massA} + {x})' },
        wrong: [
          {
            left: '{priceA} \\cdot {massA} + {priceB} \\cdot {x}',
            right: '{priceMix} \\cdot {x}',
            why: { en: 'The blend is both kinds together: its mass is $m_1 + x$.', de: 'Die Mischung sind beide Sorten zusammen: Ihre Masse ist $m_1 + x$.' },
          },
          {
            left: '{priceA} \\cdot {massA} + {priceB} \\cdot {x}',
            right: '{priceMix}',
            why: { en: 'The blend’s price is per kilogram: it is paid for each kilogram of the blend.', de: 'Der Preis der Mischung gilt pro Kilogramm: Er wird für jedes Kilogramm der Mischung bezahlt.' },
          },
        ],
        solved: '\\frac{({priceA} - {priceMix}) \\cdot {massA}}{{priceMix} - {priceB}}',
        sides: (x) => [priceA * massA + priceB * x, priceMix * (massA + x)],
        build: { en: 'What both kinds cost on their own is what the blend costs: its price times its whole mass.', de: 'Was beide Sorten einzeln kosten, kostet auch die Mischung: ihr Preis mal ihre ganze Masse.' },
      };
    }
    case 'meeting': {
      const { speedA, speedB, x } = drawUntil(
        () => ({ speedA: drawn(random, scenario.speedA), speedB: drawn(random, scenario.speedB), x: drawn(random, scenario.x) }),
        (d) => d.speedA !== d.speedB && Number.isInteger((d.speedA + d.speedB) * d.x),
      );
      const distance = (speedA + speedB) * x;
      const kmh = '\\tfrac{\\mathrm{km}}{\\mathrm{h}}';
      return {
        values: [
          { key: 'distance', symbol: 's', value: distance, unit: '\\mathrm{km}' },
          { key: 'speedA', symbol: 'v_1', value: speedA, unit: kmh },
          { key: 'speedB', symbol: 'v_2', value: speedB, unit: kmh },
        ],
        x,
        equation: { left: '{speedA} \\cdot {x} + {speedB} \\cdot {x}', right: '{distance}' },
        wrong: [
          {
            left: '{speedA} \\cdot {x} - {speedB} \\cdot {x}',
            right: '{distance}',
            why: { en: 'Coming towards each other, the two stretches add up to the whole distance.', de: 'Wenn sie aufeinander zukommen, ergeben beide Strecken zusammen die ganze Entfernung.' },
          },
          {
            left: '({speedA} + {speedB}) \\cdot {distance}',
            right: '{x}',
            why: { en: 'A stretch is speed times time: it is the time $x$ that multiplies the speeds.', de: 'Eine Strecke ist Geschwindigkeit mal Zeit: Die Zeit $x$ wird mit den Geschwindigkeiten multipliziert.' },
          },
        ],
        solved: '\\frac{{distance}}{{speedA} + {speedB}}',
        sides: (x) => [(speedA + speedB) * x, distance],
        build: { en: 'Each rides speed times time $x$; together the two stretches make the distance.', de: 'Jeder legt Geschwindigkeit mal Zeit $x$ zurück; zusammen ergeben beide Strecken die Entfernung.' },
      };
    }
  }
}

/** The task's text, its values written where the scenario has their keys. */
const taskText = (scenario: Scenario, task: Task): Both =>
  both((l) => fill(scenario.text[l], (key) => `$${written(task.values.find((v) => v.key === key)!, l)}$`));

/** A setting-up station's help. */
const SETUP_HINTS = (task: Task) =>
  hints(
    { text: { en: 'Which amount does the text give, and how is it made up from $x$?', de: 'Welche Größe gibt der Text an, und wie setzt sie sich aus $x$ zusammen?' }, card: 'setup' },
    { text: task.build, card: 'setup' },
    { text: both(`$${inSymbols(task, task.equation)}$`), card: 'setup' },
  );

export function makeLinear(random: Random, _given: string, scenario: Scenario): Sheet {
  const task = taskOf(random, scenario);
  const unit = scenario.unit;
  const right = both((l) => inNumbers(task, task.equation, l));
  const given: Given[] = task.values.map((v) => ({ id: v.key, symbol: v.symbol, value: both((l) => written(v, l)), ...(v.money ? { currency: true } : {}) }));

  // The numbers alone, as the equation is written without units; the result then in the unit asked.
  const names = { x: 'x', ...Object.fromEntries(task.values.map((v) => [v.key, v.symbol])) };
  const plainUnit = unit.replace(/\\mathrm\{([^}]*)\}\^\{(\d)\}/g, '$1^$2').replace(/\\mathrm\{([^}]*)\}/g, '$1');
  const working = {
    setup: [{ line: inSymbols(task, task.equation) }],
    solve: [
      { line: inSymbols(task, task.equation) },
      worked('x', fill(task.solved, (key) => `\\sym{${key}}`), Object.fromEntries(task.values.map((v) => [v.key, String(v.value)])), { names, unit: plainUnit }),
    ],
  };

  const choose: Station = {
    id: 'setup-choice',
    kind: 'A6',
    levels: [1, 2],
    title: { en: 'The equation', de: 'Die Gleichung' },
    question: { en: `Which equation describes the task? $x$ is ${scenario.unknown.en}.`, de: `Welche Gleichung beschreibt die Aufgabe? $x$ ist ${scenario.unknown.de}.` },
    check: {
      type: 'choice',
      options: random.shuffle([
        { id: 'right', text: both((l) => `$${right[l]}$`), right: true },
        ...task.wrong.map((w, k) => ({ id: `wrong${k + 1}`, text: both((l) => `$${inNumbers(task, w, l)}$`), why: w.why })),
      ]),
    },
    after: ['given'],
    cards: ['setup'],
    hints: SETUP_HINTS(task),
    solution: both((l) => `$${right[l]}$`),
  };

  const setUp: Station = {
    id: 'setup',
    kind: 'A9',
    levels: [3, 4],
    title: { en: 'Set up the equation', de: 'Gleichung aufstellen' },
    question: {
      en: `Set up an equation for $x$, where $x$ is ${scenario.unknown.en}: with the numbers of the text and without units, or with the symbols of Gegeben.`,
      de: `Stelle eine Gleichung für $x$ auf, wobei $x$ ${scenario.unknown.de} ist: mit den Zahlen aus dem Text und ohne Einheiten, oder mit den Formelzeichen von Gegeben.`,
    },
    check: {
      type: 'equation',
      expected: [inSymbols(task, task.equation)],
      values: Object.fromEntries(task.values.map((v) => [v.symbol, String(v.value)])),
    },
    placeholder: '2 + 3x = 11',
    after: ['given', 'asked'],
    cards: ['setup'],
    hints: SETUP_HINTS(task),
    solution: right,
    working: working.setup,
  };

  const solve = valueStation({
    id: 'solve',
    title: { en: 'Solve for $x$', de: 'Nach $x$ auflösen' },
    question: { en: `${scenario.question.en} Solve your equation, and give $x$ with its unit.`, de: `${scenario.question.de} Löse deine Gleichung und gib $x$ mit Einheit an.` },
    check: { expected: `${task.x}\\,${unit}` },
    // The unit as typed: `m^2` for `\mathrm{m}^{2}`.
    placeholder: `12 ${unit.replace(/\\mathrm\{([^}]*)\}/g, '$1').replace(/[{}]/g, '')}`,
    after: ['setup-choice', 'setup'],
    cards: ['linear'],
    hints: [
      { text: { en: 'Get the terms with $x$ on one side and the numbers on the other.', de: 'Bringe die Terme mit $x$ auf eine Seite und die Zahlen auf die andere.' }, card: 'linear' },
      { text: { en: 'Do the same on both sides, then divide by the number in front of $x$.', de: 'Tu auf beiden Seiten dasselbe, dann teile durch die Zahl vor dem $x$.' }, card: 'linear' },
      both((l) => `$x = ${side(task, task.solved, l)}$`),
    ],
    solution: both((l) => `$${right[l]} \\;\\Rightarrow\\; x = ${side(task, task.solved, l)} = ${figure(task.x, l)}\\,${unit}$`),
    working: working.solve,
  });

  // Other results a classmate might have: a few steps off, all above zero.
  const step = scenario.x.step;
  const offsets = random.shuffle([-3, -2, -1, 1, 2, 3].filter((k) => task.x + k * step > 0)).slice(0, 2);
  const candidates = offsets.map((k) => Number((task.x + k * step).toPrecision(12)));
  const substituted = (x: number, l: Language) => {
    const [left, rightSide] = task.sides(x);
    const at = figure(x, l);
    const [a, b] = [figure(Number(left.toPrecision(8)), l), figure(Number(rightSide.toPrecision(8)), l)];
    return task.equation.right.includes('{x}')
      ? `$${side(task, task.equation.left, l, at)} = ${a}$, $${side(task, task.equation.right, l, at)} = ${b}$`
      : `$${side(task, task.equation.left, l, at)} = ${a} \\neq ${b}$`;
  };

  const probe: Station = {
    id: 'probe',
    kind: 'A6',
    title: { en: 'The check', de: 'Die Probe' },
    question: {
      en: 'Three classmates solved the same equation. Put each result into it: which one passes the check?',
      de: 'Drei Mitschüler haben dieselbe Gleichung gelöst. Setze jedes Ergebnis ein: Welches besteht die Probe?',
    },
    check: {
      type: 'choice',
      options: random.shuffle([
        { id: 'right', text: both((l) => `$x = ${figure(task.x, l)}$`), right: true },
        ...candidates.map((x, k) => ({ id: `other${k + 1}`, text: both((l) => `$x = ${figure(x, l)}$`), why: both((l) => substituted(x, l)) })),
      ]),
    },
    after: ['solve'],
    cards: ['probe'],
    hints: [
      { text: { en: 'Put one result in for $x$ on both sides and work each side out.', de: 'Setze ein Ergebnis für $x$ auf beiden Seiten ein und rechne jede Seite aus.' }, card: 'probe' },
      { text: { en: 'Only one result makes both sides equal.', de: 'Nur ein Ergebnis macht beide Seiten gleich.' }, card: 'probe' },
      { text: { en: 'It is the one you got when you solved the equation.', de: 'Es ist das, was du beim Lösen herausbekommen hast.' } },
    ],
    solution: both((l) => {
      const [left] = task.sides(task.x);
      const at = figure(task.x, l);
      const worked = `$${side(task, task.equation.left, l, at)} = ${figure(Number(left.toPrecision(8)), l)}`;
      // A right side without x is the number already: it is not written twice.
      return task.equation.right.includes('{x}') ? `${worked} = ${side(task, task.equation.right, l, at)}$` : `${worked}$`;
    }),
  };

  return {
    intro: INTRO,
    scenario: taskText(scenario, task),
    parts: [
      {
        title: { en: 'a) Given and asked', de: 'a) Gegeben und gesucht' },
        task: { en: 'Name what is given, and call what is asked $x$.', de: 'Benennen Sie Gegebenes, und nennen Sie das Gesuchte $x$.' },
        stations: [
          givenStation(given, {
            decoys: [{ id: 'x', symbol: 'x' }],
            cards: ['setup'],
            hints: [
              { en: 'Look at the unit of each value, and at the words around it in the text.', de: 'Sieh dir die Einheit jedes Werts an, und die Worte um ihn herum im Text.' },
              { en: 'A price per unit carries the unit it is per; an amount of money only €.', de: 'Ein Preis pro Einheit trägt die Einheit, für die er gilt; ein Geldbetrag nur €.' },
              { en: '$x$ is what is asked: no value of the text goes to it.', de: '$x$ ist das Gesuchte: Kein Wert aus dem Text gehört dazu.' },
            ],
          }),
          askedX(scenario.unknown, ['given']),
        ],
      },
      {
        title: { en: 'b) The equation', de: 'b) Die Gleichung' },
        task: { en: 'Set up an equation for $x$.', de: 'Stellen Sie eine Gleichung für $x$ auf.' },
        stations: [choose, setUp],
      },
      {
        title: { en: 'c) Solving', de: 'c) Lösen' },
        task: { en: 'Solve the equation.', de: 'Lösen Sie die Gleichung.' },
        stations: [solve],
      },
      {
        title: { en: 'd) The check', de: 'd) Die Probe' },
        task: { en: 'Check your solution by putting it into the equation.', de: 'Machen Sie die Probe.' },
        stations: [probe],
      },
    ],
    further: [],
    cards: [SETUP, LINEAR, PROBE],
  };
}

export const LINEAR_EQUATIONS = defineGenerator({
  id: 'linear-equations',
  family: 'M1',
  title: { en: 'Linear equations', de: 'Lineare Gleichungen' },
  summary: { en: 'A task in words as an equation in x, solved and checked.', de: 'Eine Textaufgabe als Gleichung in x, gelöst und mit Probe.' },
  given: GIVEN,
  scenarios: SCENARIOS,
  make: makeLinear,
});
