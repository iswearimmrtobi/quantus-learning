import { logicStation } from '@sdk/builders';
import { columns, fromBase, inBase } from '@sdk/bits';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { drawn } from '@sdk/scenarios';
import { BINARY_ADDITION } from '../cards';
import { ANY, choiceStation, INTRO, t } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D10 Binäre Addition: two unsigned words added column by column with their carries, the result
 * read back, and whether the register wrapped (the carry out of the word).
 */
export function makeBinaryAddition(random: Random, _given: string, scenario: Scenario): Sheet {
  const { width } = scenario;
  const x = drawn(random, scenario.count);
  const y = drawn(random, scenario.added);
  const a = inBase(x, 2, width);
  const b = inBase(y, 2, width);
  const sum = columns(a, b, 'add', width);
  const shown = Number(fromBase(sum.result, 2));
  const wraps = sum.c;
  const fill = (text: string) => text.replace('{a}', String(x)).replace('{b}', String(y));
  return {
    intro: INTRO,
    scenario: t(
      `${fill(scenario.text.en)} In binary: $${a}_2 + ${b}_2$.`,
      `${fill(scenario.text.de)} Binär: $${a}_2 + ${b}_2$.`,
    ),
    parts: [
      {
        title: t('a) Adding', 'a) Addieren'),
        stations: [
          logicStation('bitRow', {
            id: 'sum',
            title: t('Column by column', 'Spalte für Spalte'),
            question: t(
              'Add the two words: the carries into each column above, the sum below, and c for a carry out of the leftmost column.',
              'Addiere die beiden Wörter: die Überträge in jede Spalte darüber, die Summe darunter und c für einen Übertrag aus der linken Spalte.',
            ),
            check: { a, b, operation: 'add', width, representation: 'unsigned', asked: ['carries', 'result', 'flags'] },
            cards: ['binary-addition'],
            hints: [
              t('Start at the right: what is the sum of the two rightmost bits?', 'Fang rechts an: Was ist die Summe der beiden rechten Bits?'),
              { text: t('$1 + 1 = 10$: write 0 and carry 1 into the next column.', '$1 + 1 = 10$: Schreib 0 und übertrage 1 in die nächste Spalte.'), card: 'binary-addition' },
              t(`The sum is $${sum.result}_2$, c is ${wraps ? 1 : 0}.`, `Die Summe ist $${sum.result}_2$, c ist ${wraps ? 1 : 0}.`),
            ],
            solution: t(`$${a}_2 + ${b}_2 = ${sum.result}_2$, c = ${wraps ? 1 : 0}.`, `$${a}_2 + ${b}_2 = ${sum.result}_2$, c = ${wraps ? 1 : 0}.`),
          }),
        ],
      },
      {
        title: t('b) What the counter shows', 'b) Was der Zähler zeigt'),
        stations: [
          logicStation('number', {
            id: 'shown',
            title: t('Read back', 'Zurückgelesen'),
            question: t('What number does the register hold now, in decimal?', 'Welche Zahl steht jetzt im Register, dezimal?'),
            check: { value: String(shown), format: { base: 10, representation: 'unsigned' }, from: { digits: sum.result, format: { base: 2, width, representation: 'unsigned' } } },
            placeholder: '0',
            after: ['sum'],
            cards: ['binary-addition'],
            hints: [
              t('Read the sum below the line, without c.', 'Lies die Summe unter dem Strich, ohne c.'),
              t('Add up the place values of its 1s.', 'Zähl die Stellenwerte ihrer 1en zusammen.'),
              t(`$${sum.result}_2 = ${shown}$`, `$${sum.result}_2 = ${shown}$`),
            ],
            solution: t(`$${sum.result}_2 = ${shown}$`, `$${sum.result}_2 = ${shown}$`),
          }),
          choiceStation(random, {
            id: 'wraps',
            title: t('Did it wrap?', 'Ist er übergelaufen?'),
            question: t(`Is ${shown} the true sum of ${x} and ${y}?`, `Ist ${shown} die wahre Summe von ${x} und ${y}?`),
            right: wraps
              ? t(`No: the true sum ${x + y} needs ${width + 1} bits; the carry c is lost and the counter wrapped.`, `Nein: Die wahre Summe ${x + y} braucht ${width + 1} Bits; der Übertrag c geht verloren und der Zähler ist übergelaufen.`)
              : t(`Yes: no carry out, c = 0; the sum fits into ${width} bits.`, `Ja: kein Übertrag hinaus, c = 0; die Summe passt in ${width} Bits.`),
            wrong: [
              wraps
                ? { text: t('Yes: the sum is always what the register shows.', 'Ja: Die Summe ist immer, was das Register zeigt.'), why: t('With c = 1 a bit is missing: the register shows the sum less $2^n$.', 'Mit c = 1 fehlt ein Bit: Das Register zeigt die Summe minus $2^n$.') }
                : { text: t('No: the counter wrapped.', 'Nein: Der Zähler ist übergelaufen.'), why: t('Without a carry out, c = 0, nothing is lost.', 'Ohne Übertrag hinaus, c = 0, geht nichts verloren.') },
              { text: t('That cannot be told from the bits.', 'Das lässt sich an den Bits nicht erkennen.'), why: t('The flag c tells it: a carry out of the leftmost column.', 'Das Flag c zeigt es: ein Übertrag aus der linken Spalte.') },
            ],
            after: ['shown'],
            cards: ['binary-addition'],
            hints: [
              t('What is the largest number the register holds?', 'Was ist die größte Zahl, die das Register fasst?'),
              { text: t('A carry out of the leftmost column has no place in the word.', 'Ein Übertrag aus der linken Spalte hat im Wort keinen Platz.'), card: 'binary-addition' },
              t(`The largest is $2^{${width}} - 1 = ${2 ** width - 1}$.`, `Die größte ist $2^{${width}} - 1 = ${2 ** width - 1}$.`),
            ],
            solution: wraps
              ? t(`It wrapped: $${x} + ${y} = ${x + y} > ${2 ** width - 1}$, the register shows $${x + y} - ${2 ** width} = ${shown}$.`, `Er ist übergelaufen: $${x} + ${y} = ${x + y} > ${2 ** width - 1}$, das Register zeigt $${x + y} - ${2 ** width} = ${shown}$.`)
              : t(`It fits: $${x} + ${y} = ${shown}$.`, `Es passt: $${x} + ${y} = ${shown}$.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [BINARY_ADDITION],
  };
}

export const BINARY_ADDITION_LESSON = defineGenerator({
  id: 'binary-addition',
  family: 'D10',
  title: t('Binary addition', 'Binäre Addition'),
  summary: t('Two words added with their carries, and whether the register wraps.', 'Zwei Wörter mit Überträgen addiert, und ob das Register überläuft.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeBinaryAddition,
});
