import { gatesStation, logicStation } from '@sdk/builders';
import { functionOf, ones } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { GATES, OPERATORS, TRUTH_TABLE } from '../cards';
import { ANY, INTRO, math, otherCircuits, rowList, t, tex, VARS3 } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D4 Schaltungen lesen und zeichnen: a gate circuit read into its expression and its table (the
 * gate outputs as columns in between), and a rule in words drawn as a circuit.
 */
export function makeCircuits(random: Random, _given: string, scenario: Scenario): Sheet {
  const { read, draw } = scenario;
  const f = functionOf(read.expr, VARS3, read.name);
  const g = functionOf(draw.expr, VARS3, draw.name);
  const out = `$${read.name}$`;
  const drawn = `$${draw.name}$`;
  return {
    intro: INTRO,
    scenario: t(
      `${scenario.text.en} The figure shows the circuit of ${out}: ${read.means.en}. ${drawn}: ${draw.means.en}. ${draw.rule.en}`,
      `${scenario.text.de} Das Bild zeigt die Schaltung von ${out}: ${read.means.de}. ${drawn}: ${draw.means.de}. ${draw.rule.de}`,
    ),
    logic: {
      kind: 'logic',
      show: 'circuit',
      function: f,
      expression: tex(read.expr),
      caption: t(`The circuit of ${out}. Its switches can be tried.`, `Die Schaltung von ${out}. Ihre Schalter lassen sich ausprobieren.`),
    },
    parts: [
      {
        title: t('a) Reading the circuit', 'a) Die Schaltung lesen'),
        stations: [
          logicStation('expression', {
            id: 'read',
            title: t(`The expression of ${out}`, `Der Ausdruck von ${out}`),
            question: t(`Write the expression of ${out} as the circuit in the figure computes it.`, `Schreib den Ausdruck von ${out} so, wie ihn die Schaltung im Bild berechnet.`),
            check: { function: f, form: 'any', example: tex(read.expr) },
            cards: ['gates', 'operators'],
            hints: [
              t('Start at the switches: what does the first gate behind them compute?', 'Fang bei den Schaltern an: Was berechnet das erste Gatter dahinter?'),
              { text: t('Write each gate’s output as an expression of its inputs, and carry it on to the next gate.', 'Schreib den Ausgang jedes Gatters als Ausdruck seiner Eingänge und trag ihn zum nächsten Gatter weiter.'), card: 'gates' },
              t('Brackets keep together what one gate computes.', 'Klammern halten zusammen, was ein Gatter berechnet.'),
            ],
            solution: t(`${out} = ${math(read.expr)}`, `${out} = ${math(read.expr)}`),
          }),
          logicStation('truthTable', {
            id: 'table',
            title: t(`The table of ${out}`, `Die Tabelle von ${out}`),
            question: t('Fill in the gate outputs in between, then the output.', 'Füll die Gatterausgänge dazwischen aus, dann den Ausgang.'),
            check: { function: f, columns: read.inner.map((x) => ({ latex: tex(x) })) },
            after: ['read'],
            cards: ['truth-table', 'operators'],
            hints: [
              t('One column per gate, in the order the signal passes them.', 'Eine Spalte je Gatter, in der Reihenfolge, in der das Signal sie durchläuft.'),
              { text: t('Each column is made from the switches and the columns before it.', 'Jede Spalte entsteht aus den Schaltern und den Spalten davor.'), card: 'operators' },
              t(`${out} is 1 in the rows ${rowList(ones(f))}.`, `${out} ist 1 in den Zeilen ${rowList(ones(f))}.`),
            ],
            solution: t(`${out} = 1 in the rows ${rowList(ones(f))}.`, `${out} = 1 in den Zeilen ${rowList(ones(f))}.`),
          }),
        ],
      },
      {
        title: t('b) Drawing a circuit', 'b) Eine Schaltung zeichnen'),
        stations: [
          gatesStation(random, {
            id: 'draw',
            title: t(`The circuit of ${drawn}`, `Die Schaltung von ${drawn}`),
            question: t(`Draw the circuit of ${drawn} from AND, OR and NOT gates, as the rule says.`, `Zeichne die Schaltung von ${drawn} aus UND-, ODER- und NICHT-Gattern, wie die Regel sagt.`),
            check: { function: g, palette: ['and', 'or', 'not'], example: tex(draw.expr) },
            others: otherCircuits(random, draw.expr, VARS3),
            after: ['table'],
            cards: ['gates'],
            hints: [
              t('Write the rule as an expression first.', 'Schreib die Regel zuerst als Ausdruck.'),
              { text: t('Each “not”, “and”, “or” of the rule is one gate.', 'Jedes „nicht“, „und“, „oder“ der Regel ist ein Gatter.'), card: 'gates' },
              t(`${drawn} = ${math(draw.expr)}`, `${drawn} = ${math(draw.expr)}`),
            ],
            solution: t(`The circuit of ${math(draw.expr)}.`, `Die Schaltung von ${math(draw.expr)}.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [GATES, OPERATORS, TRUTH_TABLE],
  };
}

export const CIRCUITS = defineGenerator({
  id: 'circuits',
  family: 'D4',
  title: t('Reading and drawing gate circuits', 'Schaltungen lesen und zeichnen'),
  summary: t('From a gate circuit to its expression and table, and from words to a circuit.', 'Von der Gatterschaltung zu Ausdruck und Tabelle, und vom Text zur Schaltung.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeCircuits,
});
