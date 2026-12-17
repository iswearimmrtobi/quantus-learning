import { logicStation } from '@sdk/builders';
import { functionOf, ones, parse } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { PRECEDENCE, TRUTH_TABLE } from '../cards';
import { ANY, INTRO, rowList, t, VARS3 } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D6 Wahrheitstabelle eines Ausdrucks: the table of an expression, its parts as columns in
 * between, and how many rows are 1.
 */
export function makeExpressionTable(_random: Random, _given: string, scenario: Scenario): Sheet {
  const f = functionOf(parse(scenario.expression), VARS3, scenario.output);
  const out = `$${scenario.output}$`;
  const right = ones(f);
  return {
    intro: INTRO,
    scenario: t(`${scenario.text.en} $${scenario.output} = ${scenario.expression}$`, `${scenario.text.de} $${scenario.output} = ${scenario.expression}$`),
    parts: [
      {
        title: t('a) The table', 'a) Die Tabelle'),
        stations: [
          logicStation('truthTable', {
            id: 'table',
            title: t(`The table of ${out}`, `Die Tabelle von ${out}`),
            question: t(
              `Fill in the table of $${scenario.output} = ${scenario.expression}$: first the columns in between, then ${out}.`,
              `Füll die Tabelle von $${scenario.output} = ${scenario.expression}$ aus: erst die Spalten dazwischen, dann ${out}.`,
            ),
            check: { function: f, columns: scenario.columns.map((latex) => ({ latex })) },
            cards: ['truth-table', 'precedence'],
            hints: [
              t('Each column in between is a part of the expression worked out on its own.', 'Jede Spalte dazwischen ist ein Teil des Ausdrucks, für sich ausgewertet.'),
              { text: t('Work from the inside out: NOT, then AND, then OR.', 'Arbeite von innen nach außen: NICHT, dann UND, dann ODER.'), card: 'precedence' },
              t(`${out} is 1 in the rows ${rowList(right)}.`, `${out} ist 1 in den Zeilen ${rowList(right)}.`),
            ],
            solution: t(`${out} = 1 in the rows ${rowList(right)}.`, `${out} = 1 in den Zeilen ${rowList(right)}.`),
          }),
        ],
      },
      {
        title: t('b) Reading it', 'b) Sie lesen'),
        stations: [
          logicStation('number', {
            id: 'count',
            title: t('How often 1?', 'Wie oft 1?'),
            question: t(`In how many of the 8 situations is ${out} = 1?`, `In wie vielen der 8 Situationen ist ${out} = 1?`),
            check: { value: String(right.length), format: { base: 10, representation: 'unsigned' } },
            placeholder: '0',
            after: ['table'],
            cards: ['truth-table'],
            hints: [
              t('Count the 1s in your column.', 'Zähl die 1en in deiner Spalte.'),
              t('Each row is one situation.', 'Jede Zeile ist eine Situation.'),
              t(`The rows ${rowList(right)}.`, `Die Zeilen ${rowList(right)}.`),
            ],
            solution: t(`${right.length}: the rows ${rowList(right)}.`, `${right.length}: die Zeilen ${rowList(right)}.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [TRUTH_TABLE, PRECEDENCE],
  };
}

export const EXPRESSION_TABLE = defineGenerator({
  id: 'expression-table',
  family: 'D6',
  title: t('The truth table of an expression', 'Wahrheitstabelle eines Ausdrucks'),
  summary: t('An expression worked out row by row, its parts as columns in between.', 'Ein Ausdruck Zeile für Zeile ausgewertet, seine Teile als Spalten dazwischen.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeExpressionTable,
});
