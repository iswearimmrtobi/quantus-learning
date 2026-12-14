import { logicStation } from '@sdk/builders';
import { bits, canonicalDnf, functionOf, maxterm, minterm, ones, parse } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { MINTERMS, ROW_INDEX, TRUTH_TABLE } from '../cards';
import { ANY, choiceStation, INTRO, rowList, t, tex, VARS3 } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D22 Kanonische DNF und Minterme: a rule's table, the minterm of one of its rows, and its
 * canonical DNF.
 */
export function makeCanonicalDnf(random: Random, _given: string, scenario: Scenario): Sheet {
  const f = functionOf(parse(scenario.expression), VARS3, 'v');
  const right = ones(f);
  const row = random.pick(right);
  const m = minterm(VARS3, row);
  const kdnf = canonicalDnf(f);
  // A minterm without its last input, for a wrong choice.
  const short = tex(minterm(VARS3.slice(0, 2), row >> 1));
  return {
    intro: INTRO,
    scenario: scenario.rule,
    parts: [
      {
        title: t('a) The table', 'a) Die Tabelle'),
        stations: [
          logicStation('truthTable', {
            id: 'table',
            title: t('When is it full?', 'Wann ist es besetzt?'),
            question: t('Fill in $v$ from the rule.', 'Füll $v$ nach der Regel aus.'),
            check: { function: f },
            cards: ['truth-table'],
            hints: [
              t('Each row is one combination of full decks.', 'Jede Zeile ist eine Kombination voller Ebenen.'),
              { text: t('Read the rule for each row.', 'Prüf die Regel für jede Zeile.'), card: 'truth-table' },
              t(`$v$ is 1 in the rows ${rowList(right)}.`, `$v$ ist 1 in den Zeilen ${rowList(right)}.`),
            ],
            solution: t(`$v = 1$ in the rows ${rowList(right)}.`, `$v = 1$ in den Zeilen ${rowList(right)}.`),
          }),
        ],
      },
      {
        title: t('b) Minterms', 'b) Minterme'),
        stations: [
          choiceStation(random, {
            id: 'minterm',
            title: t(`The minterm of row ${row}`, `Der Minterm von Zeile ${row}`),
            question: t(`Which AND is 1 in row ${row} only?`, `Welches UND ist nur in Zeile ${row} gleich 1?`),
            right: t(`$${tex(m)}$`, `$${tex(m)}$`),
            wrong: [
              { text: t(`$${tex(maxterm(VARS3, row))}$`, `$${tex(maxterm(VARS3, row))}$`), why: t('That is an OR: it is 0 in this row only, a maxterm.', 'Das ist ein ODER: Es ist nur in dieser Zeile 0, ein Maxterm.') },
              { text: t(`$${short}$`, `$${short}$`), why: t('An input is missing: it is 1 in two rows.', 'Ein Eingang fehlt: Es ist in zwei Zeilen 1.') },
            ],
            after: ['table'],
            cards: ['minterms', 'row-index'],
            hints: [
              t(`What are $c$, $b$, $a$ in row ${row}?`, `Was sind $c$, $b$, $a$ in Zeile ${row}?`),
              { text: t('An input that is 0 there comes negated, so that the AND is 1.', 'Ein Eingang, der dort 0 ist, kommt negiert, damit das UND 1 ist.'), card: 'minterms' },
              t(`$${row} = ${bits(row, 3)}_2$`, `$${row} = ${bits(row, 3)}_2$`),
            ],
            solution: t(`$m_${row} = ${tex(m)}$`, `$m_${row} = ${tex(m)}$`),
          }),
          logicStation('expression', {
            id: 'kdnf',
            title: t('The canonical DNF', 'Die kanonische DNF'),
            question: t('Write the canonical DNF of $v$: the OR of its minterms.', 'Schreib die kanonische DNF von $v$: das ODER ihrer Minterme.'),
            check: { function: f, form: 'canonicalDnf', example: tex(kdnf) },
            after: ['minterm'],
            cards: ['minterms'],
            hints: [
              t('Which rows are 1?', 'Welche Zeilen sind 1?'),
              { text: t('One minterm per such row, all joined by OR.', 'Ein Minterm je solcher Zeile, alle mit ODER verknüpft.'), card: 'minterms' },
              t(`The minterms of the rows ${rowList(right)}.`, `Die Minterme der Zeilen ${rowList(right)}.`),
            ],
            solution: t(`$v = ${tex(kdnf)}$`, `$v = ${tex(kdnf)}$`),
          }),
        ],
      },
    ],
    further: [],
    cards: [MINTERMS, TRUTH_TABLE, ROW_INDEX],
  };
}

export const CANONICAL_DNF = defineGenerator({
  id: 'canonical-dnf',
  family: 'D22',
  title: t('Canonical DNF and minterms', 'Kanonische DNF und Minterme'),
  summary: t('One minterm per row that is 1: the canonical DNF of a rule.', 'Ein Minterm je Zeile mit 1: die kanonische DNF einer Regel.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeCanonicalDnf,
});
