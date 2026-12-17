import { logicStation } from '@sdk/builders';
import { bits, ones, randomFunction } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { KV_MAP, ROW_INDEX } from '../cards';
import { choiceStation, INTRO, listed, rowList, t, VARS3, VARS4 } from '../common';

/**
 * D26 Das KV-Diagramm: which rows are neighbours in the map (one input apart, around the edges
 * too), and a function's table entered into the map.
 */

export const GIVEN = [
  { id: 'three', label: t('Three inputs', 'Drei Eingänge') },
  { id: 'four', label: t('Four inputs', 'Vier Eingänge') },
];

export function makeKvMap(random: Random, given: string): Sheet {
  const inputs = given === 'four' ? VARS4 : VARS3;
  const n = inputs.length;
  const f = randomFunction(random, { inputs, ones: n === 4 ? [5, 9] : [3, 5], name: 'f' });
  const row = random.int(0, (1 << n) - 1);
  const neighbours = inputs.map((_, k) => row ^ (1 << (n - 1 - k))).sort((p, q) => p - q);
  // Numbers one apart that are no neighbours, for the wrong choices.
  const near = [row - 1, row + 1].filter((r) => r >= 0 && r < 1 << n && !neighbours.includes(r));
  const wrongNear = [...new Set([...near, ...neighbours.slice(1)])].sort((p, q) => p - q);
  const onlyBelow = neighbours.filter((r) => r < row);
  const list = (rows: number[]) => ({ en: listed(rows.map(String), 'en'), de: listed(rows.map(String), 'de') });
  const options = [
    { text: list(wrongNear), why: t('Neighbours differ in one input, not in their number by one.', 'Nachbarn unterscheiden sich in einem Eingang, nicht in ihrer Nummer um eins.') },
    ...(onlyBelow.length && onlyBelow.length < neighbours.length ? [{ text: list(onlyBelow), why: t('Every input gives one neighbour: one for each input turned over.', 'Jeder Eingang gibt einen Nachbarn: einen für jeden umgedrehten Eingang.') }] : []),
  ].filter((o, k, all) => o.text.en !== list(neighbours).en && o.text.en !== '' && all.findIndex((p) => p.text.en === o.text.en) === k);
  return {
    intro: INTRO,
    scenario: t(
      `A function $f$ of ${inputs.map((x) => `$${x}$`).join(', ')}, given by its table in the figure. $f$ is 1 in the rows ${rowList(ones(f))}.`,
      `Eine Funktion $f$ von ${inputs.map((x) => `$${x}$`).join(', ')}, durch ihre Tabelle im Bild gegeben. $f$ ist 1 in den Zeilen ${rowList(ones(f))}.`,
    ),
    logic: { kind: 'logic', show: 'table', function: f, caption: t('The truth table of $f$.', 'Die Wahrheitstabelle von $f$.') },
    parts: [
      {
        title: t('a) Neighbours', 'a) Nachbarn'),
        stations: [
          choiceStation(random, {
            id: 'neighbours',
            title: t(`The neighbours of row ${row}`, `Die Nachbarn von Zeile ${row}`),
            question: t(`Which cells of the KV map are the neighbours of row ${row}?`, `Welche Zellen des KV-Diagramms sind die Nachbarn von Zeile ${row}?`),
            right: list(neighbours),
            wrong: options,
            cards: ['kv-map', 'row-index'],
            hints: [
              t(`Write ${row} in binary with ${n} bits.`, `Schreib ${row} binär mit ${n} Bits.`),
              { text: t('A neighbour has one input turned over: one bit changed.', 'Ein Nachbar hat einen Eingang umgedreht: ein Bit geändert.'), card: 'kv-map' },
              t(`$${row} = ${bits(row, n)}_2$: turn over each bit in turn.`, `$${row} = ${bits(row, n)}_2$: Dreh jedes Bit der Reihe nach um.`),
            ],
            solution: t(`The rows ${rowList(neighbours)}: one bit of $${bits(row, n)}$ turned over each.`, `Die Zeilen ${rowList(neighbours)}: je ein Bit von $${bits(row, n)}$ umgedreht.`),
          }),
        ],
      },
      {
        title: t('b) The map', 'b) Das Diagramm'),
        stations: [
          logicStation('kvFill', {
            id: 'fill',
            title: t('From the table into the map', 'Von der Tabelle ins Diagramm'),
            question: t('Enter $f$ into the KV map: each cell takes the value of the row whose number it shows.', 'Trag $f$ ins KV-Diagramm ein: Jede Zelle bekommt den Wert der Zeile, deren Nummer sie zeigt.'),
            check: { function: f },
            after: ['neighbours'],
            cards: ['kv-map'],
            hints: [
              t('Find the cell with the number of each row that is 1.', 'Such die Zelle mit der Nummer jeder Zeile, die 1 ist.'),
              { text: t('The bars at the edge show where each input is 1.', 'Die Balken am Rand zeigen, wo ein Eingang 1 ist.'), card: 'kv-map' },
              t(`1 in the cells ${rowList(ones(f))}, 0 in all others.`, `1 in den Zellen ${rowList(ones(f))}, 0 in allen anderen.`),
            ],
            solution: t(`1 in the cells ${rowList(ones(f))}.`, `1 in den Zellen ${rowList(ones(f))}.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [KV_MAP, ROW_INDEX],
  };
}

export const KV_MAP_LESSON = defineGenerator({
  id: 'kv-map',
  family: 'D26',
  title: t('The KV map', 'Das KV-Diagramm'),
  summary: t('Neighbours one input apart, and a table entered into the map.', 'Nachbarn, die sich in einem Eingang unterscheiden, und eine Tabelle ins Diagramm eingetragen.'),
  given: GIVEN,
  make: makeKvMap,
});
