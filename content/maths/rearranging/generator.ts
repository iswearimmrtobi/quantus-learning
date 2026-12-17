import { givenStation, hints, valueStation, worked } from '@sdk/builders';
import { defineGenerator, type Sheet, type Station, type Variant } from '@sdk/model';
import type { Random } from '@sdk/random';
import { drawn } from '@sdk/scenarios';
import { both, type Both, type Language } from '@sdk/text';
import { num, significant } from '@sdk/values';
import { REARRANGE } from '../cards';
import { askedStation, INTRO } from '../common';
import SCENARIOS, { type Quantity, type Scenario } from './scenarios';

/**
 * M2 Formeln umstellen: a formula of three quantities, rearranged for the one the task asks, then
 * the two values the text gives put in. The rearranged formula must have that quantity alone on
 * one side; any form of it counts.
 */

export const GIVEN: Variant[] = [{ id: 'any', label: { en: 'A formula and two values', de: 'Eine Formel und zwei Werte' } }];

/** `template` with each `{key}` as `to` gives it. */
const fill = (template: string, to: (key: string) => string) => template.replace(/\{(\w+)\}/g, (_, key: string) => to(key));

/** A value with its unit, LaTeX. */
const written = (value: number, quantity: Quantity, language: Language) => `${num(value, language)}\\,${quantity.unit}`;

/**
 * How the formula is rearranged for `asked`: the steps, and its right side with `asked` alone on
 * the left, `{key}` standing for each quantity.
 */
function rearranged(scenario: Scenario, asked: string): { right: string; steps: Both } {
  const [a, b] = scenario.factors;
  const symbol = (key: string) => [scenario.whole, a, b].find((q) => q.key === key)!.symbol;
  if (asked === scenario.whole.key) {
    // Only from a quotient form (`v = s/t`): the denominator goes over.
    const denominator = scenario.alone === a.key ? b : a;
    return {
      right: `{${scenario.alone}} \\cdot {${denominator.key}}`,
      steps: { en: `Multiply both sides by $${denominator.symbol}$.`, de: `Multipliziere beide Seiten mit $${denominator.symbol}$.` },
    };
  }
  const other = asked === a.key ? b : a;
  const right = `\\frac{{${scenario.whole.key}}}{{${other.key}}}`;
  if (scenario.alone === scenario.whole.key)
    return { right, steps: { en: `Divide both sides by $${other.symbol}$.`, de: `Teile beide Seiten durch $${other.symbol}$.` } };
  // The denominator of a quotient form: up first, then alone.
  return {
    right,
    steps: {
      en: `Multiply both sides by $${symbol(asked)}$, then divide both sides by $${other.symbol}$.`,
      de: `Multipliziere beide Seiten mit $${symbol(asked)}$, dann teile beide Seiten durch $${other.symbol}$.`,
    },
  };
}

/** A quantity's unit as a line of working writes its result: `km/h`, `cm^3`; none for Ω, which is written by itself. */
const unitOf = (unit: string) => {
  const plain = unit
    .replace(/\\[td]?frac\{(.*)\}\{(.*)\}/, '$1/$2')
    .replace(/\\mathrm\{([^}]*)\}\^\{(\d)\}/g, '$1^$2')
    .replace(/\\mathrm\{([^}]*)\}/g, '$1');
  return /[\\{}]/.test(plain) ? undefined : plain;
};

export function makeRearranging(random: Random, _given: string, scenario: Scenario): Sheet {
  const ask = random.pick(scenario.asks);
  const [a, b] = scenario.factors;
  const values: Record<string, number> = { [a.key]: drawn(random, a.values), [b.key]: drawn(random, b.values) };
  values[scenario.whole.key] = significant(values[a.key] * values[b.key], 12);
  const quantities = [scenario.whole, a, b];
  const asked = quantities.find((q) => q.key === ask.key)!;
  const given = quantities.filter((q) => q !== asked);
  const value = (q: Quantity) => both((l) => written(values[q.key], q, l));
  const { right, steps } = rearranged(scenario, asked.key);
  const quantity = (key: string) => quantities.find((q) => q.key === key)!;
  const solved = `${asked.symbol} = ${fill(right, (key) => quantity(key).symbol)}`;
  const formula = scenario.formula;
  /** The value asked, as the two given make it: the right side in numbers, with their units. */
  const inNumbers = (l: Language) => fill(right, (key) => written(values[key], quantity(key), l));

  const names = Object.fromEntries(quantities.map((q) => [q.key, q.symbol]));
  const unit = unitOf(asked.unit);
  const working = {
    rearrange: [{ line: formula }, { note: steps, line: solved }],
    insert: [
      worked(asked.key, fill(right, (key) => `\\sym{${key}}`), Object.fromEntries(given.map((q) => [q.key, `${values[q.key]}\\,${q.unit}`])), { names, ...(unit ? { unit } : {}) }),
    ],
  };

  const rearrange: Station = {
    id: 'rearrange',
    kind: 'A9',
    title: { en: `Rearrange for $${asked.symbol}$`, de: `Nach $${asked.symbol}$ umstellen` },
    question: { en: `Rearrange $${formula}$ for $${asked.symbol}$: $${asked.symbol}$ alone on one side.`, de: `Stelle $${formula}$ nach $${asked.symbol}$ um: $${asked.symbol}$ allein auf einer Seite.` },
    check: { type: 'equation', expected: [solved], solvedFor: asked.symbol },
    placeholder: `${asked.symbol} = `,
    after: ['given', 'asked'],
    cards: ['rearrange'],
    hints: hints(
      { text: { en: `What is done to $${asked.symbol}$ in the formula? Undo it on both sides.`, de: `Was geschieht in der Formel mit $${asked.symbol}$? Mach es auf beiden Seiten rückgängig.` }, card: 'rearrange' },
      { text: steps, card: 'rearrange' },
      both(`$${solved}$`),
    ),
    solution: both(`$${solved}$`),
    working: working.rearrange,
  };

  const insert = valueStation({
    id: 'insert',
    title: { en: `${asked.name.en[0].toUpperCase()}${asked.name.en.slice(1)} $${asked.symbol}$`, de: `${asked.name.de[0].toUpperCase()}${asked.name.de.slice(1)} $${asked.symbol}$` },
    question: { en: `${ask.question.en} Put the values into your formula.`, de: `${ask.question.de} Setze die Werte in deine Formel ein.` },
    check: { expected: inNumbers('en') },
    placeholder: `12 ${asked.unit.replace(/\\[td]?frac\{([^}]*)\}\{([^}]*)\}/, '$1/$2').replace(/\\mathrm\{([^}]*)\}/g, '$1').replace(/\\Omega/, 'Ohm').replace(/[{}]/g, '')}`,
    after: ['rearrange'],
    cards: ['rearrange'],
    hints: [
      { en: 'Take the formula you rearranged.', de: 'Nimm die Formel, die du umgestellt hast.' },
      { en: 'Put in each value with its unit; the units work out with the numbers.', de: 'Setze jeden Wert mit seiner Einheit ein; die Einheiten rechnen sich mit den Zahlen.' },
      both((l) => `$${asked.symbol} = ${inNumbers(l)}$`),
    ],
    solution: both((l) => `$${asked.symbol} = ${inNumbers(l)} = ${written(values[asked.key], asked, l)}$`),
    working: working.insert,
  });

  return {
    intro: INTRO,
    scenario: both((l) => `${fill(ask.text[l], (key) => `$${written(values[key], quantity(key), l)}$`)} ${l === 'de' ? 'Es gilt' : 'The formula is'} $${formula}$.`),
    parts: [
      {
        title: { en: 'a) Given and asked', de: 'a) Gegeben und gesucht' },
        task: { en: 'Name what is given and what is asked, with symbols.', de: 'Benennen Sie Gegebenes und Gesuchtes mit Formelzeichen.' },
        stations: [
          givenStation(
            given.map((q) => ({ id: q.key, symbol: q.symbol, value: value(q) })),
            {
              decoys: [{ id: asked.key, symbol: asked.symbol }],
              cards: ['rearrange'],
              hints: [
                { en: 'Look at the unit of each value.', de: 'Sieh dir die Einheit jedes Werts an.' },
                { en: 'Each quantity of the formula has its unit: find it among the values.', de: 'Jede Größe der Formel hat ihre Einheit: Finde sie unter den Werten.' },
                { en: `$${asked.symbol}$ is what is asked: no value of the text goes to it.`, de: `$${asked.symbol}$ ist das Gesuchte: Kein Wert aus dem Text gehört dazu.` },
              ],
            },
          ),
          askedStation([{ id: asked.key, symbol: asked.symbol }], asked.name, ['given']),
        ],
      },
      {
        title: { en: 'b) Rearranging', de: 'b) Umstellen' },
        task: { en: `Rearrange the formula for $${asked.symbol}$.`, de: `Stellen Sie die Formel nach $${asked.symbol}$ um.` },
        stations: [rearrange],
      },
      {
        title: { en: 'c) The values', de: 'c) Die Werte' },
        task: { en: `Calculate $${asked.symbol}$.`, de: `Berechnen Sie $${asked.symbol}$.` },
        stations: [insert],
      },
    ],
    further: [],
    cards: [REARRANGE],
  };
}

export const REARRANGING = defineGenerator({
  id: 'rearranging',
  family: 'M2',
  title: { en: 'Rearranging formulas', de: 'Formeln umstellen' },
  summary: { en: 'A formula rearranged for the quantity asked, then the values put in.', de: 'Eine Formel nach der gesuchten Größe umgestellt, dann die Werte eingesetzt.' },
  given: GIVEN,
  scenarios: SCENARIOS,
  make: makeRearranging,
});
