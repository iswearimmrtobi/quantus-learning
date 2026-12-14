import { logicStation } from '@sdk/builders';
import { bits, ones, randomFunction } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { ROW_INDEX, TRUTH_TABLE } from '../cards';
import { choiceStation, INTRO, rowList, t, VARS3, VARS4 } from '../common';

/**
 * D16 Zeilenindex (Dezimaläquivalent): the index of an input setting, the setting of an index, and
 * a function given by the rows where it is 1 filled into its table.
 */

export const GIVEN = [
  { id: 'three', label: t('Three inputs', 'Drei Eingänge') },
  { id: 'four', label: t('Four inputs', 'Vier Eingänge') },
];

/** The setting of `row` over `inputs`, as LaTeX `c = 1,\ b = 0,\ a = 1`. */
const setting = (inputs: string[], row: number) => inputs.map((x, k) => `${x} = ${bits(row, inputs.length)[k]}`).join(',\\ ');

export function makeRowIndex(random: Random, given: string): Sheet {
  const inputs = given === 'four' ? VARS4 : VARS3;
  const n = inputs.length;
  const rows = 1 << n;
  const [asked, shown, ...others] = random.shuffle(Array.from({ length: rows }, (_, row) => row));
  const f = randomFunction(random, { inputs, ones: n === 4 ? [4, 8] : [2, 5], name: 'f' });
  const right = ones(f);
  const weights = inputs.map((x, k) => `${x} \\cdot ${2 ** (n - 1 - k)}`).join(' + ');
  // Wrong settings for the index `shown`: read from the wrong end, and one off.
  const reversed = parseInt(bits(shown, n).split('').reverse().join(''), 2);
  const wrong = [reversed, shown ^ 1, ...others].filter((row, k, all) => row !== shown && all.indexOf(row) === k).slice(0, 2);
  return {
    intro: INTRO,
    scenario: t(
      `A function $f$ of the ${n} inputs ${inputs.map((x) => `$${x}$`).join(', ')}, listed most significant first. $f$ is 1 in the rows ${rowList(right)} and 0 in all others.`,
      `Eine Funktion $f$ der ${n} Eingänge ${inputs.map((x) => `$${x}$`).join(', ')}, höchstwertig zuerst. $f$ ist 1 in den Zeilen ${rowList(right)} und 0 in allen anderen.`,
    ),
    parts: [
      {
        title: t('a) Rows and their index', 'a) Zeilen und ihr Index'),
        stations: [
          logicStation('number', {
            id: 'index',
            title: t('Which row?', 'Welche Zeile?'),
            question: t(`Which row is $${setting(inputs, asked)}$?`, `Welche Zeile ist $${setting(inputs, asked)}$?`),
            check: { value: String(asked), format: { base: 10, representation: 'unsigned' } },
            placeholder: '0',
            cards: ['row-index'],
            hints: [
              t('Read the input values as one binary number.', 'Lies die Eingangswerte als eine Binärzahl.'),
              { text: t(`The first input is worth ${2 ** (n - 1)}, the last 1.`, `Der erste Eingang ist ${2 ** (n - 1)} wert, der letzte 1.`), card: 'row-index' },
              t(`$${weights}$`, `$${weights}$`),
            ],
            solution: t(`$${bits(asked, n)}_2 = ${asked}$`, `$${bits(asked, n)}_2 = ${asked}$`),
          }),
          choiceStation(random, {
            id: 'setting',
            title: t(`Row ${shown}`, `Zeile ${shown}`),
            question: t(`Which input setting is row ${shown}?`, `Welche Eingangsbelegung ist Zeile ${shown}?`),
            right: t(`$${setting(inputs, shown)}$`, `$${setting(inputs, shown)}$`),
            wrong: wrong.map((row) => ({
              text: t(`$${setting(inputs, row)}$`, `$${setting(inputs, row)}$`),
              why: row === reversed ? t('Read the other way round: the first input is the most significant.', 'Andersherum gelesen: Der erste Eingang ist der höchstwertige.') : t(`That is row ${row}.`, `Das ist Zeile ${row}.`),
            })),
            after: ['index'],
            cards: ['row-index'],
            hints: [
              t(`Write ${shown} in binary with ${n} bits.`, `Schreib ${shown} binär mit ${n} Bits.`),
              { text: t('The bits from the left are the inputs in their order.', 'Die Bits von links sind die Eingänge in ihrer Reihenfolge.'), card: 'row-index' },
              t(`$${shown} = ${bits(shown, n)}_2$`, `$${shown} = ${bits(shown, n)}_2$`),
            ],
            solution: t(`$${shown} = ${bits(shown, n)}_2$: $${setting(inputs, shown)}$`, `$${shown} = ${bits(shown, n)}_2$: $${setting(inputs, shown)}$`),
          }),
        ],
      },
      {
        title: t('b) The table from the rows', 'b) Die Tabelle aus den Zeilen'),
        stations: [
          logicStation('truthTable', {
            id: 'table',
            title: t('The table of $f$', 'Die Tabelle von $f$'),
            question: t(`Fill in $f$: 1 in the rows ${rowList(right)}, 0 elsewhere.`, `Füll $f$ aus: 1 in den Zeilen ${rowList(right)}, sonst 0.`),
            check: { function: f },
            after: ['setting'],
            cards: ['row-index', 'truth-table'],
            hints: [
              t('Find each row by its number in front.', 'Find jede Zeile an ihrer Nummer davor.'),
              { text: t('All the other rows are 0.', 'Alle anderen Zeilen sind 0.'), card: 'row-index' },
              t(`${right.length} ones, ${rows - right.length} zeros.`, `${right.length} Einsen, ${rows - right.length} Nullen.`),
            ],
            solution: t(`1 in the rows ${rowList(right)}.`, `1 in den Zeilen ${rowList(right)}.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [ROW_INDEX, TRUTH_TABLE],
  };
}

export const ROW_INDEX_LESSON = defineGenerator({
  id: 'row-index',
  family: 'D16',
  title: t('Row index', 'Zeilenindex (Dezimaläquivalent)'),
  summary: t('A row’s inputs read as a binary number, and a function given by its rows.', 'Die Eingänge einer Zeile als Binärzahl gelesen, und eine Funktion durch ihre Zeilen gegeben.'),
  given: GIVEN,
  make: makeRowIndex,
});
