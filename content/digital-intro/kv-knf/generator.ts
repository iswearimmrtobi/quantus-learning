import { logicStation } from '@sdk/builders';
import type { LogicBit } from '@sdk/checks';
import { minimalCover, minimalForm, randomFunction, termOf } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { KV_BLOCKS, KV_MAP } from '../cards';
import { ANY, INTRO, math, t, tex } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D28 Minimale KNF im KV-Diagramm: the 0s of a function covered by as few and as large blocks as
 * possible, and the minimal KNF read from them, one sum per block.
 */
/** A random function whose minimal KNF has two sums or more, and is shorter than its canonical one. */
function drawFunction(random: Random, inputs: string[], name: string) {
  for (;;) {
    const f = randomFunction(random, { inputs, ones: inputs.length === 4 ? [8, 11] : [4, 5], name });
    // Two sums or more, and a block larger than one cell: the canonical KNF is then not minimal.
    const cover = minimalCover(f, 'knf');
    if (cover.length > 1 && cover.some((p) => p.includes('-'))) return f;
  }
}

export function makeKvKnf(random: Random, _given: string, scenario: Scenario): Sheet {
  const { inputs } = scenario;
  const given = scenario.ones;
  const values: LogicBit[] = Array.from({ length: 1 << inputs.length }, (_, row) => (given?.includes(row) ? '1' : '0'));
  const f = given ? { inputs, name: scenario.output, values } : drawFunction(random, inputs, scenario.output);
  const cover = minimalCover(f, 'knf');
  const minimal = minimalForm(f, 'knf');
  const out = `$${scenario.output}$`;
  const blocks = cover.map((p) => math(termOf(p, inputs, 'knf')));
  return {
    intro: INTRO,
    scenario: scenario.text ?? t(`A function $f$ of ${inputs.map((x) => `$${x}$`).join(', ')}, given by its KV map in the figure.`, `Eine Funktion $f$ von ${inputs.map((x) => `$${x}$`).join(', ')}, durch ihr KV-Diagramm im Bild gegeben.`),
    logic: { kind: 'logic', show: 'kmap', function: f, caption: t(`The KV map of ${out}.`, `Das KV-Diagramm von ${out}.`) },
    parts: [
      {
        title: t('a) The blocks', 'a) Die Blöcke'),
        stations: [
          logicStation('kvBlocks', {
            id: 'blocks',
            title: t('Cover the 0s', 'Die 0en abdecken'),
            question: t(
              'For a KNF, draw blocks over the 0s: 1, 2, 4 or 8 cells side by side, around the edges too. Cover every 0 with as few and as large blocks as possible.',
              'Zeichne für eine KNF Blöcke über die 0en: 1, 2, 4 oder 8 Zellen nebeneinander, auch über die Ränder. Deck jede 0 mit möglichst wenigen und großen Blöcken ab.',
            ),
            check: { function: f, form: 'knf', minimal: true },
            cards: ['kv-blocks', 'kv-map'],
            hints: [
              t('Find the largest blocks first.', 'Such zuerst die größten Blöcke.'),
              { text: t('A 0 that fits into one largest block only must be covered by that block.', 'Eine 0, die nur in einen einzigen größten Block passt, muss von diesem Block abgedeckt werden.'), card: 'kv-blocks' },
              t(`${cover.length} blocks.`, `${cover.length} Blöcke.`),
            ],
            solution: t(`The blocks ${blocks.join(', ')}.`, `Die Blöcke ${blocks.join(', ')}.`),
          }),
        ],
      },
      {
        title: t('b) The minimal KNF', 'b) Die minimale KNF'),
        stations: [
          logicStation('expression', {
            id: 'minimal',
            title: t(`${out} as short as it goes`, `${out} so kurz wie möglich`),
            question: t(`Write the minimal KNF of ${out}: one sum per block.`, `Schreib die minimale KNF von ${out}: eine Summe je Block.`),
            check: { function: f, form: 'minimalKnf', example: tex(minimal) },
            after: ['blocks'],
            cards: ['kv-blocks'],
            hints: [
              t('Which inputs stay the same throughout a block?', 'Welche Eingänge bleiben in einem Block gleich?'),
              { text: t('Those make its sum: plain where they are 0, negated where 1. The others drop out.', 'Die bilden seine Summe: normal, wo sie 0 sind, negiert, wo 1. Die anderen fallen weg.'), card: 'kv-blocks' },
              t(`The sums ${blocks.join(', ')}.`, `Die Summen ${blocks.join(', ')}.`),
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

export const KV_KNF = defineGenerator({
  id: 'kv-knf',
  family: 'D28',
  title: t('Minimal KNF with the KV map', 'Minimale KNF im KV-Diagramm'),
  summary: t('The 0s covered by the largest blocks, and the minimal KNF read from them.', 'Die 0en mit den größten Blöcken abgedeckt und die minimale KNF daraus gelesen.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeKvKnf,
});
