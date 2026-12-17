import { logicStation } from '@sdk/builders';
import { functionOf, ones } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { TRUTH_TABLE } from '../cards';
import { choiceStation, INTRO, rowList, t, VARS2, VARS3 } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D1 Aussagen und Wahrheitstabellen: what a statement is (true or false, nothing else), how many
 * rows a table of n inputs has, and the truth table of a rule given in words.
 */

export const GIVEN = [
  { id: 'two', label: t('Two inputs', 'Zwei Eingänge') },
  { id: 'three', label: t('Three inputs', 'Drei Eingänge') },
];

export function makeStatements(random: Random, given: string, scenario: Scenario): Sheet {
  const n = given === 'three' ? 3 : 2;
  const vars = n === 3 ? VARS3 : VARS2;
  const rule = scenario.rules.find((r) => r.inputs === n)!;
  const f = functionOf(rule.expr, vars, 'f');
  const s = scenario.statements;
  const named = vars.map((x) => ({ en: `$${x}$: ${s[x as 'a'].en}`, de: `$${x}$: ${s[x as 'a'].de}` }));
  const rows = 1 << n;
  const right = ones(f);
  return {
    intro: INTRO,
    scenario: t(
      `${scenario.device.en}. ${named.map((x) => x.en).join(' ')} $f$: ${s.f.en} ${rule.text.en} True is 1, false is 0.`,
      `${scenario.device.de}. ${named.map((x) => x.de).join(' ')} $f$: ${s.f.de} ${rule.text.de} Wahr ist 1, falsch ist 0.`,
    ),
    parts: [
      {
        title: t('a) Statements', 'a) Aussagen'),
        stations: [
          choiceStation(random, {
            id: 'statement',
            title: t('Which is a statement?', 'Was ist eine Aussage?'),
            question: t('Which of these sentences is a statement?', 'Welcher dieser Sätze ist eine Aussage?'),
            right: s.f,
            wrong: random.shuffle(scenario.notStatements).slice(0, 2),
            cards: ['truth-table'],
            hints: [
              t('Can the sentence be true or false?', 'Kann der Satz wahr oder falsch sein?'),
              { text: t('A statement is either true or false, never both and never neither.', 'Eine Aussage ist entweder wahr oder falsch, nie beides und nie keins von beiden.'), card: 'truth-table' },
              t('Questions, commands and wishes are no statements.', 'Fragen, Aufforderungen und Wünsche sind keine Aussagen.'),
            ],
            solution: t(`“${s.f.en}” is true or false: a statement.`, `„${s.f.de}“ ist wahr oder falsch: eine Aussage.`),
          }),
          choiceStation(random, {
            id: 'rows',
            title: t('How many rows?', 'Wie viele Zeilen?'),
            question: t(`How many rows has the truth table of $f$ with its ${n} inputs?`, `Wie viele Zeilen hat die Wahrheitstabelle von $f$ mit ihren ${n} Eingängen?`),
            right: t(String(rows), String(rows)),
            wrong: [
              { text: t(String(2 * n), String(2 * n)), why: t('Each input doubles the rows: it is $2^n$, not $2n$.', 'Jeder Eingang verdoppelt die Zeilen: Es sind $2^n$, nicht $2n$.') },
              { text: t(String(n), String(n)), why: t('One row is one setting of all inputs together.', 'Eine Zeile ist eine Stellung aller Eingänge zusammen.') },
              { text: t(String(rows * 2), String(rows * 2)), why: t(`That would be ${n + 1} inputs.`, `Das wären ${n + 1} Eingänge.`) },
            ].filter((w) => w.text.en !== String(rows)),
            after: ['statement'],
            cards: ['truth-table'],
            hints: [
              t('How many settings has one input? Two?', 'Wie viele Stellungen hat ein Eingang? Zwei?'),
              t('Each input more doubles them.', 'Jeder weitere Eingang verdoppelt sie.'),
              t(`$2^${n}$`, `$2^${n}$`),
            ],
            solution: t(`$2^${n} = ${rows}$ rows.`, `$2^${n} = ${rows}$ Zeilen.`),
          }),
        ],
      },
      {
        title: t('b) The truth table', 'b) Die Wahrheitstabelle'),
        stations: [
          logicStation('truthTable', {
            id: 'table',
            title: t('When is $f$ true?', 'Wann ist $f$ wahr?'),
            question: t('Fill in the column $f$ from the rule, row by row.', 'Füll die Spalte $f$ nach der Regel aus, Zeile für Zeile.'),
            check: { function: f },
            after: ['rows'],
            cards: ['truth-table'],
            hints: [
              t('Read a row: which statements hold there?', 'Lies eine Zeile: Welche Aussagen gelten dort?'),
              { text: t('Then ask the rule: does $f$ hold with those?', 'Dann frag die Regel: Gilt $f$ damit?'), card: 'truth-table' },
              t(`$f$ is 1 in ${right.length === 1 ? 'one row' : `${right.length} rows`}.`, `$f$ ist in ${right.length === 1 ? 'einer Zeile' : `${right.length} Zeilen`} 1.`),
            ],
            solution: t(`$f = 1$ in the rows ${rowList(right)}.`, `$f = 1$ in den Zeilen ${rowList(right)}.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [TRUTH_TABLE],
  };
}

export const STATEMENTS = defineGenerator({
  id: 'statements',
  family: 'D1',
  title: t('Statements and truth tables', 'Aussagen und Wahrheitstabellen'),
  summary: t('Statements that are true or false, and the truth table of a rule.', 'Aussagen, die wahr oder falsch sind, und die Wahrheitstabelle einer Regel.'),
  given: GIVEN,
  scenarios: SCENARIOS,
  make: makeStatements,
});
