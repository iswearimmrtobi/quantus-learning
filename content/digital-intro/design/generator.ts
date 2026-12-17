import { gatesStation, logicStation } from '@sdk/builders';
import { functionOf, minimalCover, minimalForm, ones, parse } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { COST, GATES, KV_BLOCKS, TRUTH_TABLE } from '../cards';
import { ANY, INTRO, math, otherCircuits, rowList, t, tex } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D36 Vom Text zur Schaltung: the whole way from a circuit said in words: its truth table, the
 * blocks in its KV map, its minimal DNF, the gate circuit, and what it costs.
 */
export function makeDesign(random: Random, _given: string, scenario: Scenario): Sheet {
  const { inputs } = scenario;
  const e = parse(scenario.expression);
  const f = functionOf(e, inputs, scenario.output);
  const minimal = minimalForm(f);
  const cover = minimalCover(f);
  const literals = cover.map((p) => p.replace(/-/g, '').length);
  const cost = literals.filter((n) => n > 1).reduce((s, n) => s + n, 0) + (cover.length > 1 ? cover.length : 0);
  const out = `$${scenario.output}$`;
  return {
    intro: INTRO,
    scenario: scenario.text,
    parts: [
      {
        title: t('a) From words to the table', 'a) Vom Text zur Tabelle'),
        stations: [
          logicStation('truthTable', {
            id: 'table',
            title: t(`The table of ${out}`, `Die Tabelle von ${out}`),
            question: t(`Fill in ${out} from the text.`, `Füll ${out} nach dem Text aus.`),
            check: { function: f },
            cards: ['truth-table'],
            hints: [
              t('Read each row as a situation.', 'Lies jede Zeile als Situation.'),
              { text: t('What does the text say the output is there?', 'Was sagt der Text, was der Ausgang dort ist?'), card: 'truth-table' },
              t(`${out} is 1 in the rows ${rowList(ones(f))}.`, `${out} ist 1 in den Zeilen ${rowList(ones(f))}.`),
            ],
            solution: t(`${out} = 1 in the rows ${rowList(ones(f))}.`, `${out} = 1 in den Zeilen ${rowList(ones(f))}.`),
          }),
        ],
      },
      {
        title: t('b) Minimising', 'b) Minimieren'),
        stations: [
          logicStation('kvBlocks', {
            id: 'blocks',
            title: t('The blocks', 'Die Blöcke'),
            question: t('Cover the 1s in the KV map with as few and as large blocks as possible.', 'Deck die 1en im KV-Diagramm mit möglichst wenigen und großen Blöcken ab.'),
            check: { function: f, form: 'dnf', minimal: true },
            after: ['table'],
            cards: ['kv-blocks'],
            hints: [
              t('Where do 1s lie side by side?', 'Wo liegen 1en nebeneinander?'),
              { text: t('The largest blocks first; every 1 covered.', 'Die größten Blöcke zuerst; jede 1 abgedeckt.'), card: 'kv-blocks' },
              t(`${cover.length} block${cover.length > 1 ? 's' : ''}.`, `${cover.length} ${cover.length > 1 ? 'Blöcke' : 'Block'}.`),
            ],
            solution: t(`One block per product of ${math(minimal)}.`, `Ein Block je Produkt von ${math(minimal)}.`),
          }),
          logicStation('expression', {
            id: 'minimal',
            title: t('The minimal DNF', 'Die minimale DNF'),
            question: t(`Write the minimal DNF of ${out}.`, `Schreib die minimale DNF von ${out}.`),
            check: { function: f, form: 'minimalDnf', example: tex(minimal) },
            after: ['blocks'],
            cards: ['kv-blocks'],
            hints: [
              t('One product per block.', 'Ein Produkt je Block.'),
              { text: t('The inputs that stay the same in a block make its product.', 'Die Eingänge, die in einem Block gleich bleiben, bilden sein Produkt.'), card: 'kv-blocks' },
              t(`${out} = ${math(minimal)}`, `${out} = ${math(minimal)}`),
            ],
            solution: t(`${out} = ${math(minimal)}`, `${out} = ${math(minimal)}`),
          }),
        ],
      },
      {
        title: t('c) The circuit', 'c) Die Schaltung'),
        stations: [
          gatesStation(random, {
            id: 'gates',
            title: t(`${out} from gates`, `${out} aus Gattern`),
            question: t(`Build ${out} from AND, OR and NOT gates, from its minimal DNF.`, `Baue ${out} aus UND-, ODER- und NICHT-Gattern, nach seiner minimalen DNF.`),
            check: { function: f, palette: ['and', 'or', 'not'], example: tex(minimal) },
            others: otherCircuits(random, minimal, inputs),
            after: ['minimal'],
            cards: ['gates'],
            hints: [
              t('One AND per product of two literals or more, one OR to join them.', 'Ein UND je Produkt aus zwei oder mehr Literalen, ein ODER, das sie verknüpft.'),
              { text: t('A NOT for each negated input.', 'Ein NICHT für jeden negierten Eingang.'), card: 'gates' },
              t(`The circuit of ${math(minimal)}.`, `Die Schaltung von ${math(minimal)}.`),
            ],
            solution: t(`The circuit of ${math(minimal)}.`, `Die Schaltung von ${math(minimal)}.`),
          }),
          logicStation('number', {
            id: 'cost',
            title: t('What it costs', 'Was sie kostet'),
            question: t('How many gate inputs has the circuit of the minimal DNF, NOTs not counted?', 'Wie viele Gattereingänge hat die Schaltung der minimalen DNF, ohne die NICHTs?'),
            check: { value: String(cost), format: { base: 10, representation: 'unsigned' } },
            placeholder: '0',
            after: ['gates'],
            cards: ['cost'],
            hints: [
              t('Count the inputs of each AND, then of the OR.', 'Zähl die Eingänge jedes UND, dann die des ODER.'),
              { text: t('A product of one literal needs no AND.', 'Ein Produkt aus einem Literal braucht kein UND.'), card: 'cost' },
              t(`The products have ${literals.join(', ')} literals.`, `Die Produkte haben ${literals.join(', ')} Literale.`),
            ],
            solution: t(`${cost} gate inputs.`, `${cost} Gattereingänge.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [TRUTH_TABLE, KV_BLOCKS, GATES, COST],
  };
}

export const DESIGN = defineGenerator({
  id: 'design',
  family: 'D36',
  title: t('From words to a circuit', 'Vom Text zur Schaltung'),
  summary: t('The whole way: words, table, KV map, minimal DNF, gates and their cost.', 'Der ganze Weg: Text, Tabelle, KV-Diagramm, minimale DNF, Gatter und ihre Kosten.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeDesign,
});
