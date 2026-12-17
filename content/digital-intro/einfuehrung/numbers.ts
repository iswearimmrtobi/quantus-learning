import { logicStation } from '@sdk/builders';
import { columns, inBase } from '@sdk/bits';
import type { Worksheet, WorksheetGenerator } from '@sdk/model';
import type { Random } from '@sdk/random';
import { BASES } from '../cards';
import { t } from '../common';

/**
 * T6 (DT4) Zahlen und Bits eingeben: how numbers in a base are typed (the base shown after the field,
 * every digit of a word written) and how a bit row is filled in: the carries above, the result
 * below, the flags beside.
 */
export function makeNumbers(random: Random): Worksheet {
  const n = random.int(9, 14);
  const hex = random.int(20, 250);
  const [x, y] = [random.int(1, 6), random.int(2, 7)];
  const a = inBase(x, 2, 4);
  const b = inBase(y, 2, 4);
  const sum = columns(a, b, 'add', 4);
  return {
    id: 'intro-numbers',
    family: 'T6',
    title: t('Typing numbers and bits', 'Zahlen und Bits eingeben'),
    intro: t('Here you type numbers in a base and fill in a row of bits.', 'Hier tippst du Zahlen in einer Basis und füllst eine Reihe von Bits aus.'),
    learn: [
      t('How to type a number in a base', 'Wie du eine Zahl in einer Basis eintippst'),
      t('Why a word is written with all its digits', 'Warum ein Wort mit allen Stellen geschrieben wird'),
      t('How to fill in the carries, the result and the flags of a sum', 'Wie du Überträge, Ergebnis und Flags einer Summe ausfüllst'),
    ],
    scenario: t(
      `A counter shows ${n} in decimal. A colour channel has the value ${hex}. Two 4-bit numbers are added: $${a}_2 + ${b}_2$.`,
      `Ein Zähler zeigt dezimal ${n}. Ein Farbkanal hat den Wert ${hex}. Zwei 4-Bit-Zahlen werden addiert: $${a}_2 + ${b}_2$.`,
    ),
    parts: [
      {
        title: t('a) Numbers', 'a) Zahlen'),
        stations: [
          logicStation('number', {
            id: 'binary',
            title: t(`${n} in binary`, `${n} binär`),
            question: t(
              `Type ${n} as a 4-bit binary number: only 0 and 1, all four digits, leading zeros too. The small 2 after the field is the base; you need not type it.`,
              `Tippe ${n} als 4-Bit-Binärzahl: nur 0 und 1, alle vier Stellen, auch führende Nullen. Die kleine 2 hinter dem Feld ist die Basis; du musst sie nicht tippen.`,
            ),
            check: { value: String(n), format: { base: 2, width: 4, representation: 'unsigned' } },
            placeholder: '0000',
            cards: ['bases'],
            hints: [
              t('Which of 8, 4, 2, 1 add up to it?', 'Welche von 8, 4, 2, 1 ergeben zusammen die Zahl?'),
              { text: t('Take the largest place value that fits, then go on with the rest.', 'Nimm den größten Stellenwert, der passt, dann mach mit dem Rest weiter.'), card: 'bases' },
              t(`${n} = 8 + ${n - 8}`, `${n} = 8 + ${n - 8}`),
            ],
            solution: t(`$${n} = ${inBase(n, 2, 4)}_2$`, `$${n} = ${inBase(n, 2, 4)}_2$`),
          }),
          logicStation('number', {
            id: 'hex',
            title: t(`${hex} in hexadecimal`, `${hex} hexadezimal`),
            question: t(
              `Type ${hex} as a byte in hexadecimal: two digits, 0–9 and A–F; small letters are fine.`,
              `Tippe ${hex} als Byte hexadezimal: zwei Stellen, 0–9 und A–F; kleine Buchstaben gehen auch.`,
            ),
            check: { value: String(hex), format: { base: 16, width: 8, representation: 'unsigned' } },
            placeholder: '00',
            after: ['binary'],
            cards: ['bases'],
            hints: [
              t('How many times does 16 go into it?', 'Wie oft passt 16 hinein?'),
              { text: t('That is the first digit; the rest is the second. 10 to 15 are A to F.', 'Das ist die erste Stelle; der Rest die zweite. 10 bis 15 sind A bis F.'), card: 'bases' },
              `$${hex} = ${Math.floor(hex / 16)} \\cdot 16 + ${hex % 16}$`,
            ],
            solution: t(`$${hex} = ${inBase(hex, 16, 2)}_{16}$`, `$${hex} = ${inBase(hex, 16, 2)}_{16}$`),
          }),
        ],
      },
      {
        title: t('b) A row of bits', 'b) Eine Reihe von Bits'),
        stations: [
          logicStation('bitRow', {
            id: 'sum',
            title: t('Adding in columns', 'Spaltenweise addieren'),
            question: t(
              'Add as you would on paper, from the right: tap a cell for 0, again for 1. Write the carry into the next column above it, the result below the line, and c for a carry out of the top column.',
              'Addiere wie auf Papier, von rechts: Tippe eine Zelle für 0, nochmal für 1. Den Übertrag schreibst du über die nächste Spalte, das Ergebnis unter den Strich und c für einen Übertrag aus der obersten Spalte.',
            ),
            check: { a, b, operation: 'add', width: 4, representation: 'unsigned', asked: ['carries', 'result', 'flags'] },
            after: ['hex'],
            cards: ['bases'],
            hints: [
              t('0 + 0 = 0, 0 + 1 = 1, 1 + 1 = 10: write 0, carry 1.', '0 + 0 = 0, 0 + 1 = 1, 1 + 1 = 10: schreib 0, Übertrag 1.'),
              t('1 + 1 + 1 = 11: write 1, carry 1.', '1 + 1 + 1 = 11: schreib 1, Übertrag 1.'),
              t(`The result is $${sum.result}_2$, c is ${sum.c ? 1 : 0}.`, `Das Ergebnis ist $${sum.result}_2$, c ist ${sum.c ? 1 : 0}.`),
            ],
            solution: t(`$${a}_2 + ${b}_2 = ${sum.result}_2$, c = ${sum.c ? 1 : 0}.`, `$${a}_2 + ${b}_2 = ${sum.result}_2$, c = ${sum.c ? 1 : 0}.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [BASES],
    spotlights: {
      binary: [
        { place: 'input', text: { en: 'One digit per box, the most significant on the left.', de: 'Eine Ziffer je Feld, die höchstwertige links.' } },
      ],
      sum: [
        { place: 'input', text: { en: 'One bit per box, the carry above.', de: 'Ein Bit je Feld, den Übertrag darüber.' } },
      ],
    },
  };
}

export const NUMBERS: WorksheetGenerator = {
  id: 'intro-numbers',
  family: 'T6',
  title: t('Typing numbers and bits', 'Zahlen und Bits eingeben'),
  summary: t('Type numbers in a base and fill in the bits of a sum.', 'Zahlen in einer Basis eintippen, die Bits einer Summe ausfüllen.'),
  given: [{ id: 'any', label: t('A counter, a colour, a sum', 'Ein Zähler, eine Farbe, eine Summe') }],
  make: makeNumbers,
};
