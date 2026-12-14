import { logicStation } from '@sdk/builders';
import type { LogicBit } from '@sdk/checks';
import { minimalCover, minimalForm, termOf } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { KV_BLOCKS, KV_MAP } from '../cards';
import { ANY, INTRO, math, t, tex } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D27 Minimale DNF im KV-Diagramm: the 1s of a function covered by as few and as large blocks as
 * possible, and the minimal DNF read from them, one product per block.
 */
export function makeKvDnf(_random: Random, _given: string, scenario: Scenario): Sheet {
  const { inputs } = scenario;
  const values: LogicBit[] = Array.from({ length: 1 << inputs.length }, (_, row) => (scenario.ones.includes(row) ? '1' : '0'));
  const f = { inputs, name: scenario.output, values };
  const cover = minimalCover(f);
  const minimal = minimalForm(f);
  const out = `$${scenario.output}$`;
  const blocks = cover.map((p) => math(termOf(p, inputs)));
  return {
    intro: INTRO,
    scenario: scenario.text,
    logic: { kind: 'logic', show: 'kmap', function: f, caption: t(`The KV map of ${out}.`, `Das KV-Diagramm von ${out}.`) },
    parts: [
      {
        title: t('a) The blocks', 'a) Die Blöcke'),
        stations: [
          logicStation('kvBlocks', {
            id: 'blocks',
            title: t('Cover the 1s', 'Die 1en abdecken'),
            question: t(
              'Draw blocks over the 1s: 1, 2, 4 or 8 cells side by side, around the edges too. Cover every 1 with as few and as large blocks as possible.',
              'Zeichne Blöcke über die 1en: 1, 2, 4 oder 8 Zellen nebeneinander, auch über die Ränder. Deck jede 1 mit möglichst wenigen und großen Blöcken ab.',
            ),
            check: { function: f, form: 'dnf', minimal: true },
            cards: ['kv-blocks', 'kv-map'],
            hints: [
              t('Find the largest blocks first.', 'Such zuerst die größten Blöcke.'),
              { text: t('A 1 that fits into one largest block only must be covered by that block.', 'Eine 1, die nur in einen einzigen größten Block passt, muss von diesem Block abgedeckt werden.'), card: 'kv-blocks' },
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
            question: t(`Write the minimal DNF of ${out}: one product per block.`, `Schreib die minimale DNF von ${out}: ein Produkt je Block.`),
            check: { function: f, form: 'minimalDnf', example: tex(minimal) },
            after: ['blocks'],
            cards: ['kv-blocks'],
            hints: [
              t('Which inputs stay the same throughout a block?', 'Welche Eingänge bleiben in einem Block gleich?'),
              { text: t('Those make its product: plain where they are 1, negated where 0. The others drop out.', 'Die bilden sein Produkt: normal, wo sie 1 sind, negiert, wo 0. Die anderen fallen weg.'), card: 'kv-blocks' },
              t(`The products ${blocks.join(', ')}.`, `Die Produkte ${blocks.join(', ')}.`),
            ],
            solution: t(`${out} = ${math(minimal)}`, `${out} = ${math(minimal)}`),
          }),
        ],
      },
    ],
    further: [],
    cards: [KV_BLOCKS, KV_MAP],
  };
}

export const KV_DNF = defineGenerator({
  id: 'kv-dnf',
  family: 'D27',
  title: t('Minimal DNF with the KV map', 'Minimale DNF im KV-Diagramm'),
  summary: t('The 1s covered by the largest blocks, and the minimal DNF read from them.', 'Die 1en mit den größten Blöcken abgedeckt und die minimale DNF daraus gelesen.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeKvDnf,
});
