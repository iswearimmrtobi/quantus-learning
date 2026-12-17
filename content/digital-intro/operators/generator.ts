import { gatesStation, logicStation } from '@sdk/builders';
import { functionOf, ones, type Expr } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import type { Both } from '@sdk/text';
import { GATES, OPERATORS, TRUTH_TABLE } from '../cards';
import { ANY, choiceStation, INTRO, math, otherCircuits, rowList, t, tex, VARS2 } from '../common';
import SCENARIOS, { type Operator, type Scenario } from './scenarios';

/**
 * D2 NICHT, UND, ODER: the three basic operators. Which one a sentence says, the truth table of a
 * rule that joins them (the negated input as a column in between), and its gate circuit.
 */

const NAMES: Record<Operator, Both> = {
  not: t('NOT', 'NICHT'),
  and: t('AND', 'UND'),
  or: t('OR', 'ODER'),
};

const WHY: Record<Operator, Both> = {
  not: t('NOT turns one statement round; here two are joined.', 'NICHT dreht eine Aussage um; hier werden zwei verknüpft.'),
  and: t('AND needs both; here one is enough, or one is turned round.', 'UND braucht beide; hier reicht einer, oder einer wird umgedreht.'),
  or: t('OR is enough with one; here it needs both, or one is turned round.', 'ODER reicht einer; hier braucht es beide, oder einer wird umgedreht.'),
};

/** The negations of the inputs in `e`, for the column in between. */
function negated(e: Expr): Expr[] {
  if (e.op === 'not' && e.of.op === 'var') return [e];
  if (e.op === 'var' || e.op === 'const' || e.op === 'not') return [];
  return e.of.flatMap(negated);
}

export function makeOperators(random: Random, _given: string, scenario: Scenario): Sheet {
  const sentence = random.pick(scenario.sentences);
  const f = functionOf(scenario.expr, VARS2, scenario.output);
  const between = negated(scenario.expr);
  const out = `$${scenario.output}$`;
  const right = ones(f);
  return {
    intro: INTRO,
    scenario: t(
      `${scenario.text.en} ${out}: ${scenario.outputMeans.en}. ${scenario.rule.en} True is 1, false is 0.`,
      `${scenario.text.de} ${out}: ${scenario.outputMeans.de}. ${scenario.rule.de} Wahr ist 1, falsch ist 0.`,
    ),
    parts: [
      {
        title: t('a) Which operator?', 'a) Welche Verknüpfung?'),
        stations: [
          choiceStation(random, {
            id: 'operator',
            title: t('Name the operator', 'Die Verknüpfung benennen'),
            question: t(`Which operator does this sentence say? “${sentence.text.en}”`, `Welche Verknüpfung sagt dieser Satz? „${sentence.text.de}“`),
            right: NAMES[sentence.operator],
            wrong: (['not', 'and', 'or'] as Operator[]).filter((o) => o !== sentence.operator).map((o) => ({ text: NAMES[o], why: WHY[o] })),
            cards: ['operators'],
            hints: [
              t('Look for the words “and”, “or” and “not”.', 'Achte auf die Wörter „und“, „oder“ und „nicht“.'),
              { text: t('Does it turn one statement round, or join two? Must both hold, or one?', 'Dreht er eine Aussage um oder verknüpft er zwei? Müssen beide gelten oder eine?'), card: 'operators' },
              t('“Both” means AND, “one or the other” OR, “not” alone NOT.', '„Beide“ heißt UND, „der eine oder der andere“ ODER, „nicht“ allein NICHT.'),
            ],
            solution: t(`${NAMES[sentence.operator].en}.`, `${NAMES[sentence.operator].de}.`),
          }),
        ],
      },
      {
        title: t('b) The truth table', 'b) Die Wahrheitstabelle'),
        stations: [
          logicStation('truthTable', {
            id: 'table',
            title: t(`The table of ${out}`, `Die Tabelle von ${out}`),
            question: t(
              `${out} is ${math(scenario.expr)}. Fill in ${between.length ? 'the columns in between, then ' : ''}${out}.`,
              `${out} ist ${math(scenario.expr)}. Füll ${between.length ? 'die Spalten dazwischen, dann ' : ''}${out} aus.`,
            ),
            check: { function: f, ...(between.length ? { columns: between.map((x) => ({ latex: tex(x) })) } : {}) },
            after: ['operator'],
            cards: ['operators', 'truth-table'],
            hints: [
              t('Do the negations first: each turns its column round.', 'Erst die Negationen: Jede dreht ihre Spalte um.'),
              { text: t('Then join the columns row by row.', 'Dann verknüpf die Spalten Zeile für Zeile.'), card: 'operators' },
              t(`${out} is 1 in the rows ${rowList(right)}.`, `${out} ist 1 in den Zeilen ${rowList(right)}.`),
            ],
            solution: t(`${out} = 1 in the rows ${rowList(right)}.`, `${out} = 1 in den Zeilen ${rowList(right)}.`),
          }),
        ],
      },
      {
        title: t('c) The gates', 'c) Die Gatter'),
        stations: [
          gatesStation(random, {
            id: 'gates',
            title: t(`${out} from gates`, `${out} aus Gattern`),
            question: t(`Build ${out} from AND, OR and NOT gates.`, `Baue ${out} aus UND-, ODER- und NICHT-Gattern.`),
            check: { function: f, palette: ['and', 'or', 'not'], example: tex(scenario.expr) },
            others: otherCircuits(random, scenario.expr, VARS2),
            after: ['table'],
            cards: ['gates'],
            hints: [
              t('One gate per operator of the expression.', 'Ein Gatter je Verknüpfung des Ausdrucks.'),
              { text: t('A NOT sits right behind the switch it negates.', 'Ein NICHT sitzt direkt hinter dem Schalter, den es negiert.'), card: 'gates' },
              t(`The last gate before the lamp is the outermost operator of ${math(scenario.expr)}.`, `Das letzte Gatter vor der Lampe ist die äußerste Verknüpfung von ${math(scenario.expr)}.`),
            ],
            solution: t(`The circuit of ${math(scenario.expr)}.`, `Die Schaltung von ${math(scenario.expr)}.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [OPERATORS, TRUTH_TABLE, GATES],
  };
}

export const OPERATORS_LESSON = defineGenerator({
  id: 'operators',
  family: 'D2',
  title: t('NOT, AND, OR', 'NICHT, UND, ODER'),
  summary: t('The three basic operators: in words, in a table, as gates.', 'Die drei Grundverknüpfungen: in Worten, in der Tabelle, als Gatter.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeOperators,
});
