import { logicStation } from '@sdk/builders';
import { and, functionOf, not, or, v } from '@sdk/logic';
import type { Worksheet, WorksheetGenerator } from '@sdk/model';
import type { Random } from '@sdk/random';
import { KV_MAP } from '../cards';
import { math, t, tex, VARS3 } from '../common';

/**
 * T4 (DT2) KV-Blöcke ziehen: how a KV map is filled in and how its blocks are drawn: a cell tapped
 * through 0 and 1, a block dragged over the cells (around the edge too) and taken away again.
 */
export function makeKv(random: Random): Worksheet {
  const [c, b, a] = VARS3.map(v);
  // Two blocks of four or two, one of them around the edge of the map.
  const lamp = random.pick([or(and(c, b), not(a)), or(and(not(c), b), and(c, a)), or(b, and(c, not(a)))]);
  const f = functionOf(lamp, VARS3, 'f');
  return {
    id: 'intro-kv',
    family: 'T4',
    title: t('Drawing KV blocks', 'KV-Blöcke ziehen'),
    intro: t('Here you fill in a KV map and drag blocks over it.', 'Hier füllst du ein KV-Diagramm aus und ziehst Blöcke darüber.'),
    learn: [
      t('How to fill in the cells of a KV map', 'Wie du die Zellen eines KV-Diagramms ausfüllst'),
      t('How to drag a block over the cells, around the edge too', 'Wie du einen Block über die Zellen ziehst, auch über den Rand'),
      t('How to take a block away again', 'Wie du einen Block wieder entfernst'),
    ],
    scenario: t(
      `The function $f = ${tex(lamp)}$ has three inputs $c, b, a$. Its truth table is in the figure, each row with its number.`,
      `Die Funktion $f = ${tex(lamp)}$ hat drei Eingänge $c, b, a$. Ihre Wahrheitstabelle steht im Bild, jede Zeile mit ihrer Nummer.`,
    ),
    logic: { kind: 'logic', show: 'table', function: f, caption: t('The truth table of $f$.', 'Die Wahrheitstabelle von $f$.') },
    parts: [
      {
        title: t('a) Fill in the map', 'a) Das Diagramm ausfüllen'),
        stations: [
          logicStation('kvFill', {
            id: 'fill',
            title: t('From the table into the map', 'Von der Tabelle ins Diagramm'),
            question: t(
              'Each cell of the map is one row of the table: its small number says which. Tap a cell once for 0, again for 1, until every cell is like its row in the table. Then press “Check”.',
              'Jede Zelle des Diagramms ist eine Zeile der Tabelle: Ihre kleine Zahl sagt, welche. Tippe eine Zelle einmal für 0, nochmal für 1, bis jede Zelle wie ihre Zeile der Tabelle ist. Dann „Prüfen“.',
            ),
            check: { function: f },
            cards: ['kv-map'],
            hints: [
              t('Look at the small number in a cell, then at that row of the table.', 'Sieh auf die kleine Zahl in einer Zelle, dann auf diese Zeile der Tabelle.'),
              { text: t('The cells are not in the order 0, 1, 2, 3: neighbours differ in one bit only.', 'Die Zellen stehen nicht in der Reihenfolge 0, 1, 2, 3: Nachbarn unterscheiden sich nur in einem Bit.'), card: 'kv-map' },
              t('Copy each row’s value into the cell with its number.', 'Übertrage den Wert jeder Zeile in die Zelle mit ihrer Nummer.'),
            ],
            solution: t('Each cell has the value of its row.', 'Jede Zelle hat den Wert ihrer Zeile.'),
          }),
        ],
      },
      {
        title: t('b) Draw the blocks', 'b) Die Blöcke ziehen'),
        stations: [
          logicStation('kvBlocks', {
            id: 'blocks',
            title: t('Blocks over the 1s', 'Blöcke über den 1en'),
            question: t(
              `Drag from one cell to another to draw a block: 1, 2 or 4 cells side by side, over 1s only. A block may run over the edge of the map and come back on the other side. Cover every 1 with as few and as large blocks as you can. A block drawn wrong is taken away with its ✕.`,
              `Zieh von einer Zelle zu einer anderen, um einen Block zu zeichnen: 1, 2 oder 4 Zellen nebeneinander, nur über 1en. Ein Block darf über den Rand laufen und auf der anderen Seite weitergehen. Deck jede 1 mit möglichst wenigen und großen Blöcken ab. Einen falschen Block entfernst du mit seinem ✕.`,
            ),
            check: { function: f, form: 'dnf', minimal: true },
            after: ['fill'],
            cards: ['kv-map'],
            hints: [
              t('Find the largest group of 1s side by side: 4 in a row or a square.', 'Such die größte Gruppe von 1en nebeneinander: 4 in einer Reihe oder ein Quadrat.'),
              { text: t('The left and the right edge are neighbours.', 'Der linke und der rechte Rand sind Nachbarn.'), card: 'kv-map' },
              t(`The blocks are those of ${math(lamp)}.`, `Die Blöcke sind die von ${math(lamp)}.`),
            ],
            solution: t(`Two blocks, one per term of ${math(lamp)}.`, `Zwei Blöcke, einer je Term von ${math(lamp)}.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [KV_MAP],
    spotlights: {
      fill: [
        { place: 'input', text: { en: 'Tap a cell to step it through 1, 0 and –.', de: 'Tippe eine Zelle an, um sie durch 1, 0 und – zu schalten.' } },
      ],
      blocks: [
        { place: 'input', text: { en: 'Drag over the cells of a block; a click on a block takes it away.', de: 'Zieh über die Zellen eines Blocks; ein Klick auf einen Block nimmt ihn weg.' } },
      ],
    },
  };
}

export const KV: WorksheetGenerator = {
  id: 'intro-kv',
  family: 'T4',
  title: t('Drawing KV blocks', 'KV-Blöcke ziehen'),
  summary: t('Fill in a KV map, drag blocks over it, take one away.', 'KV-Diagramm ausfüllen, Blöcke ziehen, einen wieder entfernen.'),
  given: [{ id: 'any', label: t('A function of three inputs', 'Eine Funktion mit drei Eingängen') }],
  make: makeKv,
};
