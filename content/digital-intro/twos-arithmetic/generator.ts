import { logicStation } from '@sdk/builders';
import { bitsValue, columns, wordBits } from '@sdk/bits';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { drawn } from '@sdk/scenarios';
import { OVERFLOW, SIGNED } from '../cards';
import { ANY, choiceStation, INTRO, SIGNED_DECIMAL, t } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D13 Zweierkomplement-Arithmetik und Überlauf: two two's complement words added or subtracted
 * column by column with their carries and the flags c and v, the result read back with its sign,
 * and whether it overflowed.
 */
export function makeTwosArithmetic(random: Random, _given: string, scenario: Scenario): Sheet {
  const { width, operation } = scenario;
  const x = drawn(random, scenario.value);
  const y = drawn(random, scenario.change);
  const a = wordBits(x, width, 'twosComplement');
  const b = wordBits(y, width, 'twosComplement');
  const row = columns(a, b, operation, width);
  const shown = Number(bitsValue(row.result, 'twosComplement'));
  const truth = operation === 'add' ? x + y : x - y;
  const overflow = row.v;
  const sign = operation === 'add' ? '+' : '-';
  const half = 2 ** (width - 1);
  const fill = (text: string) => text.replace('{a}', String(x)).replace('{b}', String(y));
  return {
    intro: INTRO,
    scenario: t(
      `${fill(scenario.text.en)} In binary: $${a}_2 ${sign} ${b}_2$.`,
      `${fill(scenario.text.de)} Binär: $${a}_2 ${sign} ${b}_2$.`,
    ),
    parts: [
      {
        title: t('a) In bits', 'a) In Bits'),
        stations: [
          logicStation('bitRow', {
            id: 'row',
            title: t('Column by column', 'Spalte für Spalte'),
            question: t(
              `Work out $${a}_2 ${sign} ${b}_2$: the ${operation === 'add' ? 'carries' : 'borrows'} above, the result below, and the flags c and v.`,
              `Rechne $${a}_2 ${sign} ${b}_2$: die ${operation === 'add' ? 'Überträge' : 'Borger'} darüber, das Ergebnis darunter und die Flags c und v.`,
            ),
            check: { a, b, operation, width, representation: 'twosComplement', asked: ['carries', 'result', 'flags'] },
            cards: ['overflow'],
            hints: [
              t('Work from the right, as with unsigned words.', 'Rechne von rechts, wie bei vorzeichenlosen Wörtern.'),
              { text: t('v is 1 when the carry into the sign bit differs from the carry out of it.', 'v ist 1, wenn sich der Übertrag ins Vorzeichenbit vom Übertrag heraus unterscheidet.'), card: 'overflow' },
              t(`The result is $${row.result}_2$, c = ${row.c ? 1 : 0}, v = ${overflow ? 1 : 0}.`, `Das Ergebnis ist $${row.result}_2$, c = ${row.c ? 1 : 0}, v = ${overflow ? 1 : 0}.`),
            ],
            solution: t(`$${a}_2 ${sign} ${b}_2 = ${row.result}_2$, c = ${row.c ? 1 : 0}, v = ${overflow ? 1 : 0}.`, `$${a}_2 ${sign} ${b}_2 = ${row.result}_2$, c = ${row.c ? 1 : 0}, v = ${overflow ? 1 : 0}.`),
          }),
        ],
      },
      {
        title: t('b) What it means', 'b) Was es bedeutet'),
        stations: [
          logicStation('number', {
            id: 'value',
            title: t('Read back', 'Zurückgelesen'),
            question: t('What value does the word hold now? With its sign.', 'Welchen Wert hat das Wort jetzt? Mit Vorzeichen.'),
            check: { value: String(shown), format: SIGNED_DECIMAL, from: { digits: row.result, format: { base: 2, width, representation: 'twosComplement' } } },
            placeholder: '0',
            after: ['row'],
            cards: ['signed'],
            hints: [
              t('Is the leftmost bit of the result 1?', 'Ist das linke Bit des Ergebnisses 1?'),
              { text: t(`The leftmost bit is worth $-${half}$.`, `Das linke Bit ist $-${half}$ wert.`), card: 'signed' },
              t(`$${row.result}_2 = ${shown}$`, `$${row.result}_2 = ${shown}$`),
            ],
            solution: t(`$${row.result}_2 = ${shown}$`, `$${row.result}_2 = ${shown}$`),
          }),
          choiceStation(random, {
            id: 'overflow',
            title: t('Overflow?', 'Überlauf?'),
            question: t(`Is ${shown} the true result of ${x} ${sign === '-' ? '−' : '+'} ${y}?`, `Ist ${shown} das wahre Ergebnis von ${x} ${sign === '-' ? '−' : '+'} ${y}?`),
            right: overflow
              ? t(`No: ${truth} lies outside $-${half}$ to $${half - 1}$; v = 1.`, `Nein: ${truth} liegt außerhalb von $-${half}$ bis $${half - 1}$; v = 1.`)
              : t('Yes: v = 0, the result stays in the range.', 'Ja: v = 0, das Ergebnis bleibt im Bereich.'),
            wrong: [
              overflow
                ? { text: t('Yes: v = 0, the result stays in the range.', 'Ja: v = 0, das Ergebnis bleibt im Bereich.'), why: t('Look at v: the carry into the sign bit and out of it differ.', 'Schau auf v: Der Übertrag ins Vorzeichenbit und der heraus unterscheiden sich.') }
                : { text: t(`No: v = 1, ${truth} does not fit.`, `Nein: v = 1, ${truth} passt nicht.`), why: t(`${truth} lies inside $-${half}$ to $${half - 1}$.`, `${truth} liegt innerhalb von $-${half}$ bis $${half - 1}$.`) },
              row.c
                ? { text: t('No: c = 1, a carry was lost.', 'Nein: c = 1, ein Übertrag ging verloren.'), why: t('In two’s complement c is dropped and tells nothing about overflow; v does.', 'Im Zweierkomplement fällt c weg und sagt nichts über einen Überlauf; v sagt es.') }
                : { text: t('That cannot be told from the bits.', 'Das lässt sich an den Bits nicht erkennen.'), why: t('The flag v tells it.', 'Das Flag v zeigt es.') },
            ],
            after: ['value'],
            cards: ['overflow'],
            hints: [
              t(`What range has a two’s complement word of ${width} bits?`, `Welchen Bereich hat ein Wort im Zweierkomplement mit ${width} Bits?`),
              { text: t('Overflow is the flag v, not c.', 'Überlauf ist das Flag v, nicht c.'), card: 'overflow' },
              t(`$${x} ${sign} ${y} = ${truth}$`, `$${x} ${sign} ${y} = ${truth}$`),
            ],
            solution: overflow
              ? t(`Overflow: $${x} ${sign} ${y} = ${truth}$ does not fit, the word shows ${shown}.`, `Überlauf: $${x} ${sign} ${y} = ${truth}$ passt nicht, das Wort zeigt ${shown}.`)
              : t(`No overflow: $${x} ${sign} ${y} = ${shown}$.`, `Kein Überlauf: $${x} ${sign} ${y} = ${shown}$.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [OVERFLOW, SIGNED],
  };
}

export const TWOS_ARITHMETIC = defineGenerator({
  id: 'twos-arithmetic',
  family: 'D13',
  title: t('Two’s complement arithmetic and overflow', 'Zweierkomplement-Arithmetik und Überlauf'),
  summary: t('Signed words added and subtracted, the flags c and v, and when it overflows.', 'Vorzeichenbehaftete Wörter addiert und subtrahiert, die Flags c und v, und wann es überläuft.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeTwosArithmetic,
});
