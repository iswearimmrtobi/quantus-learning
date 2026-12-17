import { logicStation } from '@sdk/builders';
import { essentials, minimalCover, ones, primes, randomFunction, termOf, type Pattern } from '@sdk/logic';
import type { LogicFunction } from '@sdk/checks';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import type { Station } from '@sdk/model';
import { COVER, IMPLICANTS } from '../cards';
import { choiceStation, INTRO, math, orderStation, t, VARS4 } from '../common';

/**
 * D32 Die Überdeckungstabelle: the steps of the cover table in order, the essential prime
 * implicants (none in a cyclic table), and a minimal cover.
 */

export const GIVEN = [
  { id: 'essentials', label: t('With essential primes', 'Mit wesentlichen Primimplikanten') },
  { id: 'cyclic', label: t('Cyclic', 'Zyklisch') },
];

export function makeCoverTable(random: Random, given: string): Sheet {
  const cyclicTable = given === 'cyclic';
  let f = randomFunction(random, { inputs: VARS4, ones: [6, 9], minPrimes: 4, cyclic: cyclicTable, name: 'f' });
  for (let attempt = 0; !cyclicTable && attempt < 100 && (!essentials(f).length || essentials(f).length === minimalCover(f).length); attempt++)
    f = randomFunction(random, { inputs: VARS4, ones: [6, 9], minPrimes: 4, name: 'f' });
  return coverTableSheet(random, f);
}

/** The sheet for the function `f` of $d, c, b, a$, its table cyclic or not. */
export function coverTableSheet(random: Random, f: LogicFunction): Sheet {
  const cyclicTable = essentials(f).length === 0;
  const all = primes(f);
  const essential = essentials(f);
  const cover = minimalCover(f);
  const term = (p: Pattern) => math(termOf(p, VARS4));
  const essentialStation: Station = cyclicTable
    ? choiceStation(random, {
        id: 'essentials',
        title: t('The essential primes', 'Die wesentlichen Primimplikanten'),
        question: t('Which prime implicants of $f$ are essential?', 'Welche Primimplikanten von $f$ sind wesentlich?'),
        right: t('None: every 1 is covered by two primes or more.', 'Keiner: Jede 1 wird von zwei oder mehr Primimplikanten abgedeckt.'),
        wrong: [
          { text: t(`${term(all[0])} alone`, `Nur ${term(all[0])}`), why: t('Look for a column with a single cross: there is none.', 'Such eine Spalte mit nur einem Kreuz: Es gibt keine.') },
          { text: t('All of them', 'Alle'), why: t('Essential is one that alone covers some 1.', 'Wesentlich ist einer, der als einziger eine 1 abdeckt.') },
        ],
        after: ['order'],
        cards: ['cover'],
        hints: [
          t('Which columns of the table have a single cross?', 'Welche Spalten der Tabelle haben nur ein Kreuz?'),
          { text: t('If none, the table is cyclic.', 'Wenn keine, ist die Tabelle zyklisch.'), card: 'cover' },
          t('Count the crosses of each column.', 'Zähl die Kreuze jeder Spalte.'),
        ],
        solution: t('None: the table is cyclic.', 'Keiner: Die Tabelle ist zyklisch.'),
      })
    : logicStation('terms', {
        id: 'essentials',
        title: t('The essential primes', 'Die wesentlichen Primimplikanten'),
        question: t('List the essential prime implicants of $f$.', 'Gib die wesentlichen Primimplikanten von $f$ an.'),
        check: { function: f, form: 'dnf', asked: 'essentials' },
        after: ['order'],
        cards: ['cover'],
        hints: [
          t('Which columns of the table have a single cross?', 'Welche Spalten der Tabelle haben nur ein Kreuz?'),
          { text: t('The prime with that cross is essential.', 'Der Primimplikant mit diesem Kreuz ist wesentlich.'), card: 'cover' },
          t(`There are ${essential.length}.`, `Es sind ${essential.length}.`),
        ],
        solution: t(`Essential: ${essential.map(term).join(', ')}.`, `Wesentlich: ${essential.map(term).join(', ')}.`),
      });
  return {
    intro: INTRO,
    scenario: t(
      `A function $f$ of $d, c, b, a$, 1 in the rows ${ones(f).join(', ')}. Its prime implicants: ${all.map(term).join(', ')}.`,
      `Eine Funktion $f$ von $d, c, b, a$, 1 in den Zeilen ${ones(f).join(', ')}. Ihre Primimplikanten: ${all.map(term).join(', ')}.`,
    ),
    logic: { kind: 'logic', show: 'kmap', function: f, caption: t('The KV map of $f$.', 'Das KV-Diagramm von $f$.') },
    parts: [
      {
        title: t('a) The table', 'a) Die Tabelle'),
        stations: [
          orderStation(random, {
            id: 'order',
            title: t('The method', 'Das Verfahren'),
            question: t('Put the steps of the cover table in order.', 'Bring die Schritte der Überdeckungstabelle in die richtige Reihenfolge.'),
            steps: [
              { id: 'table', text: t('One row per prime, one column per 1; a cross where the prime covers the 1.', 'Eine Zeile je Primimplikant, eine Spalte je 1; ein Kreuz, wo der Primimplikant die 1 abdeckt.') },
              { id: 'essential', text: t('Take the primes that hold the only cross of a column: the essentials.', 'Nimm die Primimplikanten, die das einzige Kreuz einer Spalte haben: die wesentlichen.') },
              { id: 'strike', text: t('Strike the columns they cover.', 'Streich die Spalten, die sie abdecken.') },
              { id: 'rest', text: t('Cover the rest with as few further primes as possible.', 'Deck den Rest mit möglichst wenigen weiteren Primimplikanten ab.') },
            ],
            cards: ['cover'],
            hints: [
              t('What must exist before anything can be read from it?', 'Was muss es geben, bevor man etwas ablesen kann?'),
              { text: t('The essentials come first: they are in every cover.', 'Die wesentlichen kommen zuerst: Sie stehen in jeder Überdeckung.'), card: 'cover' },
              t('Table, essentials, strike, the rest.', 'Tabelle, wesentliche, streichen, der Rest.'),
            ],
            solution: t('Table, essentials, strike their columns, cover the rest with few primes.', 'Tabelle, wesentliche, ihre Spalten streichen, den Rest mit wenigen Primimplikanten abdecken.'),
          }),
          essentialStation,
        ],
      },
      {
        title: t('b) A minimal cover', 'b) Eine minimale Überdeckung'),
        stations: [
          logicStation('terms', {
            id: 'cover',
            title: t('As few primes as possible', 'So wenige Primimplikanten wie möglich'),
            question: t('List the prime implicants of a minimal cover of $f$.', 'Gib die Primimplikanten einer minimalen Überdeckung von $f$ an.'),
            check: { function: f, form: 'dnf', asked: 'cover' },
            after: ['essentials'],
            cards: ['cover', 'implicants'],
            hints: [
              cyclicTable ? t('Choose one prime to start with, and strike its columns.', 'Wähl einen Primimplikanten zum Anfang und streich seine Spalten.') : t('Start with the essentials and strike their columns.', 'Fang mit den wesentlichen an und streich ihre Spalten.'),
              { text: t('Then take the prime that covers most of the columns left.', 'Dann nimm den Primimplikanten, der die meisten übrigen Spalten abdeckt.'), card: 'cover' },
              t(`${cover.length} primes are enough.`, `${cover.length} Primimplikanten reichen.`),
            ],
            solution: t(`For example ${cover.map(term).join(', ')}.`, `Zum Beispiel ${cover.map(term).join(', ')}.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [COVER, IMPLICANTS],
  };
}

export const COVER_TABLE = defineGenerator({
  id: 'cover-table',
  family: 'D32',
  title: t('The cover table', 'Die Überdeckungstabelle'),
  summary: t('Essential primes first, then as few others as cover the rest, cyclic tables too.', 'Erst die wesentlichen Primimplikanten, dann möglichst wenige weitere, auch zyklisch.'),
  given: GIVEN,
  make: makeCoverTable,
});
