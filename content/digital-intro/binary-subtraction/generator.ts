import { logicStation } from '@sdk/builders';
import { columns, fromBase, inBase } from '@sdk/bits';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { drawn } from '@sdk/scenarios';
import { BINARY_SUBTRACTION } from '../cards';
import { ANY, choiceStation, INTRO, t } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D11 Binäre Subtraktion: one unsigned word taken from another column by column with its borrows,
 * the result read back, and whether the register wrapped below 0 (the borrow out of the word).
 */
export function makeBinarySubtraction(random: Random, _given: string, scenario: Scenario): Sheet {
  const { width } = scenario;
  const x = drawn(random, scenario.count);
  const y = drawn(random, scenario.taken);
  const a = inBase(x, 2, width);
  const b = inBase(y, 2, width);
  const sum = columns(a, b, 'subtract', width);
  const shown = Number(fromBase(sum.result, 2));
  const wraps = sum.c;
  const fill = (text: string) => text.replace('{a}', String(x)).replace('{b}', String(y));
  return {
    intro: INTRO,
    scenario: t(
      `${fill(scenario.text.en)} In binary: $${a}_2 - ${b}_2$.`,
      `${fill(scenario.text.de)} Binär: $${a}_2 - ${b}_2$.`,
    ),
    parts: [
      {
        title: t('a) Subtracting', 'a) Subtrahieren'),
        stations: [
          logicStation('bitRow', {
            id: 'sum',
            title: t('Column by column', 'Spalte für Spalte'),
            question: t(
              'Subtract the second word from the first: the borrows into each column above, the difference below, and c for a borrow out of the leftmost column.',
              'Zieh das zweite Wort vom ersten ab: die Borger in jede Spalte darüber, die Differenz darunter und c für einen Borger aus der linken Spalte.',
            ),
            check: { a, b, operation: 'subtract', width, representation: 'unsigned', asked: ['carries', 'result', 'flags'] },
            cards: ['binary-subtraction'],
            hints: [
              t('Start at the right: what is the upper bit less the lower one?', 'Fang rechts an: Was ist das obere Bit minus das untere?'),
              { text: t('$0 - 1$: borrow 1 from the next column, $10 - 1 = 1$.', '$0 - 1$: Leih 1 aus der nächsten Spalte, $10 - 1 = 1$.'), card: 'binary-subtraction' },
              t(`The difference is $${sum.result}_2$, c is ${wraps ? 1 : 0}.`, `Die Differenz ist $${sum.result}_2$, c ist ${wraps ? 1 : 0}.`),
            ],
            solution: t(`$${a}_2 - ${b}_2 = ${sum.result}_2$, c = ${wraps ? 1 : 0}.`, `$${a}_2 - ${b}_2 = ${sum.result}_2$, c = ${wraps ? 1 : 0}.`),
          }),
        ],
      },
      {
        title: t('b) What the register shows', 'b) Was das Register zeigt'),
        stations: [
          logicStation('number', {
            id: 'shown',
            title: t('Read back', 'Zurückgelesen'),
            question: t('What number does the register hold now, in decimal?', 'Welche Zahl steht jetzt im Register, dezimal?'),
            check: { value: String(shown), format: { base: 10, representation: 'unsigned' }, from: { digits: sum.result, format: { base: 2, width, representation: 'unsigned' } } },
            placeholder: '0',
            after: ['sum'],
            cards: ['binary-subtraction'],
            hints: [
              t('Read the difference below the line, without c.', 'Lies die Differenz unter dem Strich, ohne c.'),
              t('Add up the place values of its 1s.', 'Zähl die Stellenwerte ihrer 1en zusammen.'),
              t(`$${sum.result}_2 = ${shown}$`, `$${sum.result}_2 = ${shown}$`),
            ],
            solution: t(`$${sum.result}_2 = ${shown}$`, `$${sum.result}_2 = ${shown}$`),
          }),
          choiceStation(random, {
            id: 'wraps',
            title: t('Did it wrap?', 'Ist es übergelaufen?'),
            question: t(`Is ${shown} the true difference ${x} − ${y}?`, `Ist ${shown} die wahre Differenz ${x} − ${y}?`),
            right: wraps
              ? t(`No: the true difference ${x - y} is below 0; the borrow c = 1 shows the register wrapped round to the top.`, `Nein: Die wahre Differenz ${x - y} ist unter 0; der Borger c = 1 zeigt, dass das Register oben wieder hereingelaufen ist.`)
              : t('Yes: no borrow out, c = 0; the difference is not below 0.', 'Ja: kein Borger hinaus, c = 0; die Differenz ist nicht unter 0.'),
            wrong: [
              wraps
                ? { text: t('Yes: the difference is always what the register shows.', 'Ja: Die Differenz ist immer, was das Register zeigt.'), why: t('With c = 1 the result is below 0: the register shows it plus $2^n$.', 'Mit c = 1 ist das Ergebnis unter 0: Das Register zeigt es plus $2^n$.') }
                : { text: t('No: the register wrapped.', 'Nein: Das Register ist übergelaufen.'), why: t('Without a borrow out, c = 0, the result is not below 0.', 'Ohne Borger hinaus, c = 0, ist das Ergebnis nicht unter 0.') },
              { text: t('That cannot be told from the bits.', 'Das lässt sich an den Bits nicht erkennen.'), why: t('The flag c tells it: a borrow out of the leftmost column.', 'Das Flag c zeigt es: ein Borger aus der linken Spalte.') },
            ],
            after: ['shown'],
            cards: ['binary-subtraction'],
            hints: [
              t('What is the smallest number the register holds?', 'Was ist die kleinste Zahl, die das Register fasst?'),
              { text: t('A borrow out of the leftmost column means the result is below 0.', 'Ein Borger aus der linken Spalte heißt: Das Ergebnis ist unter 0.'), card: 'binary-subtraction' },
              t('Unsigned, the smallest is 0.', 'Vorzeichenlos ist die kleinste 0.'),
            ],
            solution: wraps
              ? t(`It wrapped: $${x} - ${y} = ${x - y} < 0$, the register shows $${x - y} + ${2 ** width} = ${shown}$.`, `Es ist übergelaufen: $${x} - ${y} = ${x - y} < 0$, das Register zeigt $${x - y} + ${2 ** width} = ${shown}$.`)
              : t(`It fits: $${x} - ${y} = ${shown}$.`, `Es passt: $${x} - ${y} = ${shown}$.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [BINARY_SUBTRACTION],
  };
}

export const BINARY_SUBTRACTION_LESSON = defineGenerator({
  id: 'binary-subtraction',
  family: 'D11',
  title: t('Binary subtraction', 'Binäre Subtraktion'),
  summary: t('One word taken from another with its borrows, and whether it goes below 0.', 'Ein Wort mit Borgern von einem anderen abgezogen, und ob es unter 0 geht.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeBinarySubtraction,
});
