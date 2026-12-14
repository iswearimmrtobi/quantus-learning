import { logicStation } from '@sdk/builders';
import { functionOf, implies, minimalForm, nand, nor, ones, v, xnor, xor, type Expr } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import type { Both } from '@sdk/text';
import { MORE_OPERATORS, OPERATORS, TRUTH_TABLE } from '../cards';
import { ANY, choiceStation, INTRO, math, rowList, t, tex, VARS2 } from '../common';
import SCENARIOS, { type Operator, type Scenario } from './scenarios';

/**
 * D3 XOR, XNOR, NAND, NOR und Implikation: the operator a device's rule is, its truth table, the
 * expression with its symbol, and the same with AND, OR and NOT only.
 */

const [b, a] = VARS2.map(v);

const EXPRESSIONS: Record<Operator, Expr> = {
  xor: xor(b, a),
  xnor: xnor(b, a),
  nand: nand(b, a),
  nor: nor(b, a),
  implies: implies(b, a),
};

const NAMES: Record<Operator, Both> = {
  xor: t('XOR (exclusive or)', 'XOR (Antivalenz)'),
  xnor: t('XNOR (equivalence)', 'XNOR (Äquivalenz)'),
  nand: t('NAND', 'NAND'),
  nor: t('NOR', 'NOR'),
  implies: t('Implication', 'Implikation'),
};

/** Where each is 1, for why another is wrong. */
const ONES: Record<Operator, Both> = {
  xor: t('XOR is 1 where the two differ.', 'XOR ist 1, wo sich beide unterscheiden.'),
  xnor: t('XNOR is 1 where the two are equal.', 'XNOR ist 1, wo beide gleich sind.'),
  nand: t('NAND is 0 only where both are 1.', 'NAND ist nur 0, wo beide 1 sind.'),
  nor: t('NOR is 1 only where both are 0.', 'NOR ist nur 1, wo beide 0 sind.'),
  implies: t('The implication is 0 only where $b = 1$ and $a = 0$.', 'Die Implikation ist nur 0, wo $b = 1$ und $a = 0$.'),
};

export function makeMoreOperators(random: Random, _given: string, scenario: Scenario): Sheet {
  const expr = EXPRESSIONS[scenario.operator];
  const f = functionOf(expr, VARS2, scenario.output);
  const out = `$${scenario.output}$`;
  const dnf = minimalForm(f);
  const others = random.shuffle((Object.keys(EXPRESSIONS) as Operator[]).filter((o) => o !== scenario.operator)).slice(0, 3);
  return {
    intro: INTRO,
    scenario: t(`${scenario.text.en} True is 1, false is 0.`, `${scenario.text.de} Wahr ist 1, falsch ist 0.`),
    parts: [
      {
        title: t('a) The operator', 'a) Die Verknüpfung'),
        stations: [
          logicStation('truthTable', {
            id: 'table',
            title: t(`The table of ${out}`, `Die Tabelle von ${out}`),
            question: t(`Fill in ${out} from the text, row by row.`, `Füll ${out} nach dem Text aus, Zeile für Zeile.`),
            check: { function: f },
            cards: ['truth-table'],
            hints: [
              t('Read each row as a situation: what happens to the output?', 'Lies jede Zeile als Situation: Was passiert mit dem Ausgang?'),
              { text: t('Start with the row the text names, then change one input at a time.', 'Fang mit der Zeile an, die der Text nennt, dann ändere einen Eingang nach dem anderen.'), card: 'truth-table' },
              t(`${out} is 1 in the rows ${rowList(ones(f))}.`, `${out} ist 1 in den Zeilen ${rowList(ones(f))}.`),
            ],
            solution: t(`${out} = 1 in the rows ${rowList(ones(f))}.`, `${out} = 1 in den Zeilen ${rowList(ones(f))}.`),
          }),
          choiceStation(random, {
            id: 'operator',
            title: t('Which operator is it?', 'Welche Verknüpfung ist es?'),
            question: t(`Which operator of $b$ and $a$ is ${out}?`, `Welche Verknüpfung von $b$ und $a$ ist ${out}?`),
            right: NAMES[scenario.operator],
            wrong: others.map((o) => ({ text: NAMES[o], why: ONES[o] })),
            after: ['table'],
            cards: ['more-operators'],
            hints: [
              t('Where is your column 1, where 0?', 'Wo ist deine Spalte 1, wo 0?'),
              { text: t('Compare it with the table of each operator.', 'Vergleiche sie mit der Tabelle jeder Verknüpfung.'), card: 'more-operators' },
              ONES[scenario.operator],
            ],
            solution: t(`${NAMES[scenario.operator].en}: ${ONES[scenario.operator].en}`, `${NAMES[scenario.operator].de}: ${ONES[scenario.operator].de}`),
          }),
        ],
      },
      {
        title: t('b) The expression', 'b) Der Ausdruck'),
        stations: [
          logicStation('expression', {
            id: 'symbol',
            title: t('With its symbol', 'Mit seinem Zeichen'),
            question: t(`Write ${out} as an expression of $b$ and $a$, with the operator’s own symbol.`, `Schreib ${out} als Ausdruck von $b$ und $a$, mit dem Zeichen der Verknüpfung.`),
            check: { function: f, form: 'any', example: tex(expr) },
            after: ['operator'],
            cards: ['more-operators'],
            hints: [
              t('Which symbol belongs to the operator you named?', 'Welches Zeichen gehört zu der Verknüpfung, die du genannt hast?'),
              { text: t('The buttons below the field give the symbols.', 'Die Knöpfe unter dem Feld geben die Zeichen.'), card: 'more-operators' },
              t(`${math(expr)}`, `${math(expr)}`),
            ],
            solution: t(`${out} = ${math(expr)}`, `${out} = ${math(expr)}`),
          }),
          logicStation('expression', {
            id: 'basic',
            title: t('With AND, OR, NOT', 'Mit UND, ODER, NICHT'),
            question: t(
              `Write ${out} with AND, OR and NOT only, as an OR of ANDs: one product for each row (or group of rows) where ${out} is 1.`,
              `Schreib ${out} nur mit UND, ODER und NICHT, als ODER von UNDs: ein Produkt je Zeile (oder Gruppe von Zeilen), wo ${out} 1 ist.`,
            ),
            check: { function: f, form: 'dnf', example: tex(dnf) },
            after: ['symbol'],
            cards: ['operators', 'more-operators'],
            hints: [
              t('In which rows is the output 1?', 'In welchen Zeilen ist der Ausgang 1?'),
              { text: t('Each such row is a product: an input that is 0 there comes negated.', 'Jede solche Zeile ist ein Produkt: Ein Eingang, der dort 0 ist, kommt negiert.'), card: 'operators' },
              t('Join the products with OR.', 'Verknüpf die Produkte mit ODER.'),
            ],
            solution: t(`For example ${out} = ${math(dnf)}`, `Zum Beispiel ${out} = ${math(dnf)}`),
          }),
        ],
      },
    ],
    further: [],
    cards: [TRUTH_TABLE, OPERATORS, MORE_OPERATORS],
  };
}

export const MORE_OPERATORS_LESSON = defineGenerator({
  id: 'more-operators',
  family: 'D3',
  title: t('XOR, XNOR, NAND, NOR and implication', 'XOR, XNOR, NAND, NOR und Implikation'),
  summary: t('Five more operators: from words to the table, the symbol and AND, OR, NOT.', 'Fünf weitere Verknüpfungen: vom Text zur Tabelle, zum Zeichen und zu UND, ODER, NICHT.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeMoreOperators,
});
