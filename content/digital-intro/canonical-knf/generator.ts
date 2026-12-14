import { logicStation } from '@sdk/builders';
import { bits, canonicalKnf, functionOf, maxterm, minterm, ones, parse, zeros } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { MAXTERMS, ROW_INDEX, TRUTH_TABLE } from '../cards';
import { ANY, choiceStation, INTRO, rowList, t, tex, VARS3 } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D24 Kanonische KNF und Maxterme: a machine's table, the maxterm of one of its stop rows, and its
 * canonical KNF.
 */
export function makeCanonicalKnf(random: Random, _given: string, scenario: Scenario): Sheet {
  const f = functionOf(parse(scenario.expression), VARS3, 'r');
  const right = ones(f);
  const stops = zeros(f);
  const row = random.pick(stops);
  const m = maxterm(VARS3, row);
  const kknf = canonicalKnf(f);
  // A maxterm without its last input, for a wrong choice.
  const short = tex(maxterm(VARS3.slice(0, 2), row >> 1));
  return {
    intro: INTRO,
    scenario: scenario.rule,
    parts: [
      {
        title: t('a) The table', 'a) Die Tabelle'),
        stations: [
          logicStation('truthTable', {
            id: 'table',
            title: t('When does it run?', 'Wann läuft sie?'),
            question: t('Fill in $r$ from the rule.', 'Füll $r$ nach der Regel aus.'),
            check: { function: f },
            cards: ['truth-table'],
            hints: [
              t('Find the rows of the stop conditions first: they are 0.', 'Such zuerst die Zeilen der Stoppbedingungen: Sie sind 0.'),
              { text: t('Read the rule for each row.', 'Prüf die Regel für jede Zeile.'), card: 'truth-table' },
              t(`$r$ is 0 in the rows ${rowList(stops)}.`, `$r$ ist 0 in den Zeilen ${rowList(stops)}.`),
            ],
            solution: t(`$r = 1$ in the rows ${rowList(right)}, 0 in ${rowList(stops)}.`, `$r = 1$ in den Zeilen ${rowList(right)}, 0 in ${rowList(stops)}.`),
          }),
        ],
      },
      {
        title: t('b) Maxterms', 'b) Maxterme'),
        stations: [
          choiceStation(random, {
            id: 'maxterm',
            title: t(`The maxterm of row ${row}`, `Der Maxterm von Zeile ${row}`),
            question: t(`Which OR is 0 in row ${row} only?`, `Welches ODER ist nur in Zeile ${row} gleich 0?`),
            right: t(`$${tex(m)}$`, `$${tex(m)}$`),
            wrong: [
              { text: t(`$${tex(minterm(VARS3, row))}$`, `$${tex(minterm(VARS3, row))}$`), why: t('That is an AND: it is 1 in this row only, a minterm.', 'Das ist ein UND: Es ist nur in dieser Zeile 1, ein Minterm.') },
              { text: t(`$${short}$`, `$${short}$`), why: t('An input is missing: it is 0 in two rows.', 'Ein Eingang fehlt: Es ist in zwei Zeilen 0.') },
            ],
            after: ['table'],
            cards: ['maxterms', 'row-index'],
            hints: [
              t(`What are $c$, $b$, $a$ in row ${row}?`, `Was sind $c$, $b$, $a$ in Zeile ${row}?`),
              { text: t('An input that is 1 there comes negated, so that the OR is 0.', 'Ein Eingang, der dort 1 ist, kommt negiert, damit das ODER 0 ist.'), card: 'maxterms' },
              t(`$${row} = ${bits(row, 3)}_2$`, `$${row} = ${bits(row, 3)}_2$`),
            ],
            solution: t(`$M_${row} = ${tex(m)}$`, `$M_${row} = ${tex(m)}$`),
          }),
          logicStation('expression', {
            id: 'kknf',
            title: t('The canonical KNF', 'Die kanonische KNF'),
            question: t('Write the canonical KNF of $r$: the AND of its maxterms.', 'Schreib die kanonische KNF von $r$: das UND ihrer Maxterme.'),
            check: { function: f, form: 'canonicalKnf', example: tex(kknf) },
            after: ['maxterm'],
            cards: ['maxterms'],
            hints: [
              t('Which rows are 0?', 'Welche Zeilen sind 0?'),
              { text: t('One maxterm per such row, all joined by AND.', 'Ein Maxterm je solcher Zeile, alle mit UND verknüpft.'), card: 'maxterms' },
              t(`The maxterms of the rows ${rowList(stops)}.`, `Die Maxterme der Zeilen ${rowList(stops)}.`),
            ],
            solution: t(`$r = ${tex(kknf)}$`, `$r = ${tex(kknf)}$`),
          }),
        ],
      },
    ],
    further: [],
    cards: [MAXTERMS, TRUTH_TABLE, ROW_INDEX],
  };
}

export const CANONICAL_KNF = defineGenerator({
  id: 'canonical-knf',
  family: 'D24',
  title: t('Canonical KNF and maxterms', 'Kanonische KNF und Maxterme'),
  summary: t('One maxterm per row that is 0: the canonical KNF of a machine’s stop rule.', 'Ein Maxterm je Zeile mit 0: die kanonische KNF der Stoppregel einer Maschine.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeCanonicalKnf,
});
