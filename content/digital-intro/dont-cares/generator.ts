import { logicStation } from '@sdk/builders';
import type { LogicBit } from '@sdk/checks';
import { minimalCover, minimalForm, mintermList, termOf } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { DONT_CARES, KV_BLOCKS, KV_MAP } from '../cards';
import { ANY, INTRO, math, rowList, t, tex } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D29 Don't Cares: a function with rows that never occur entered into the KV map with its don't
 * cares, its 1s covered by blocks that may take don't cares in, and its minimal DNF.
 */
export function makeDontCares(_random: Random, _given: string, scenario: Scenario): Sheet {
  const { inputs } = scenario;
  const values: LogicBit[] = Array.from({ length: 1 << inputs.length }, (_, row) => (scenario.ones.includes(row) ? '1' : scenario.dontCares.includes(row) ? '-' : '0'));
  const f = { inputs, name: scenario.output, values };
  const cover = minimalCover(f);
  const minimal = minimalForm(f);
  const out = `$${scenario.output}$`;
  const blocks = cover.map((p) => math(termOf(p, inputs)));
  return {
    intro: INTRO,
    scenario: t(`${scenario.text.en} In short: $${scenario.output} = ${mintermList(f)}$.`, `${scenario.text.de} Kurz: $${scenario.output} = ${mintermList(f)}$.`),
    parts: [
      {
        title: t('a) The map with its don’t cares', 'a) Das Diagramm mit seinen Don’t Cares'),
        stations: [
          logicStation('kvFill', {
            id: 'fill',
            title: t('Fill in the map', 'Das Diagramm ausfüllen'),
            question: t('Enter the function into the KV map: 1, 0, or – for a row that never occurs. Tap a cell to step through them.', 'Trag die Funktion ins KV-Diagramm ein: 1, 0 oder – für eine Zeile, die nie vorkommt. Tippe eine Zelle an, um sie durchzuschalten.'),
            check: { function: f },
            cards: ['dont-cares', 'kv-map'],
            hints: [
              t('Which rows never occur?', 'Welche Zeilen kommen nie vor?'),
              { text: t('They get –, the don’t cares.', 'Sie bekommen –, die Don’t Cares.'), card: 'dont-cares' },
              t(`1 in ${rowList(scenario.ones)}, – in ${rowList(scenario.dontCares)}, 0 elsewhere.`, `1 in ${rowList(scenario.ones)}, – in ${rowList(scenario.dontCares)}, sonst 0.`),
            ],
            solution: t(`1 in ${rowList(scenario.ones)}, – in ${rowList(scenario.dontCares)}.`, `1 in ${rowList(scenario.ones)}, – in ${rowList(scenario.dontCares)}.`),
          }),
          logicStation('kvBlocks', {
            id: 'blocks',
            title: t('Blocks with don’t cares', 'Blöcke mit Don’t Cares'),
            question: t('Cover the 1s with as few and as large blocks as possible. A block may take don’t cares in.', 'Deck die 1en mit möglichst wenigen und großen Blöcken ab. Ein Block darf Don’t Cares mitnehmen.'),
            check: { function: f, form: 'dnf', minimal: true },
            after: ['fill'],
            cards: ['dont-cares', 'kv-blocks'],
            hints: [
              t('Count the don’t cares as 1 where that makes a block larger.', 'Zähl die Don’t Cares als 1, wo das einen Block größer macht.'),
              { text: t('Every 1 must be covered; the don’t cares need not be.', 'Jede 1 muss abgedeckt werden; die Don’t Cares müssen nicht.'), card: 'dont-cares' },
              t(`${cover.length} blocks.`, `${cover.length} Blöcke.`),
            ],
            solution: t(`The blocks ${blocks.join(', ')}.`, `Die Blöcke ${blocks.join(', ')}.`),
          }),
        ],
      },
      {
        title: t('b) The minimal DNF', 'b) Die minimale DNF'),
        stations: [
          logicStation('expression', {
            id: 'minimal',
            title: t(`${out} as short as it goes`, `${out} so kurz wie möglich`),
            question: t(`Write the minimal DNF of ${out}.`, `Schreib die minimale DNF von ${out}.`),
            check: { function: f, form: 'minimalDnf', example: tex(minimal) },
            after: ['blocks'],
            cards: ['kv-blocks', 'dont-cares'],
            hints: [
              t('One product per block.', 'Ein Produkt je Block.'),
              { text: t('The inputs that stay the same in a block make its product.', 'Die Eingänge, die in einem Block gleich bleiben, bilden sein Produkt.'), card: 'kv-blocks' },
              t(`The products ${blocks.join(', ')}.`, `Die Produkte ${blocks.join(', ')}.`),
            ],
            solution: t(`${out} = ${math(minimal)}`, `${out} = ${math(minimal)}`),
          }),
        ],
      },
    ],
    further: [],
    cards: [DONT_CARES, KV_BLOCKS, KV_MAP],
  };
}

export const DONT_CARES_LESSON = defineGenerator({
  id: 'dont-cares',
  family: 'D29',
  title: t('Don’t cares', 'Don’t Cares'),
  summary: t('Rows that never occur: free to take into a block, and a shorter DNF.', 'Zeilen, die nie vorkommen: frei für einen Block, und eine kürzere DNF.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeDontCares,
});
