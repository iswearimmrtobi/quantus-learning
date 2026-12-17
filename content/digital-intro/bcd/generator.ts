import { logicStation } from '@sdk/builders';
import { inBase } from '@sdk/bits';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { drawn } from '@sdk/scenarios';
import { BCD } from '../cards';
import { ANY, choiceStation, INTRO, t } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D15 BCD-Code: a number written in BCD, a BCD word read back, and which of some words is no
 * valid BCD.
 */

/** `n` in BCD: four bits per decimal digit, `digits` digits, groups apart. */
const bcd = (n: number, digits: number) => [...String(n).padStart(digits, '0')].map((d) => inBase(Number(d), 2, 4)).join('\\ ');

export function makeBcd(random: Random, _given: string, scenario: Scenario): Sheet {
  const { width } = scenario;
  const digits = width / 4;
  const n = drawn(random, scenario.values);
  let m = drawn(random, scenario.values);
  if (m === n) m = m === scenario.values.to ? m - 1 : m + 1;
  const word = bcd(m, digits).replace(/\\ /g, '');
  const format = { base: 2, width, representation: 'bcd' as const };
  const fill = (text: string) => text.replace('{n}', String(n)).replace('{word}', `$${word}$`);
  // A word with one group above 9, and two valid ones.
  const bad = random.int(10, 15);
  const invalid = [...String(random.int(1, 9))].map((d) => inBase(Number(d), 2, 4)).concat(inBase(bad, 2, 4)).join('\\ ');
  const [v1, v2] = random.shuffle(Array.from({ length: 90 }, (_, k) => k + 10)).slice(0, 2);
  const valid = [bcd(v1, 2), bcd(v2, 2)];
  return {
    intro: INTRO,
    scenario: t(fill(scenario.text.en), fill(scenario.text.de)),
    parts: [
      {
        title: t('a) Writing and reading', 'a) Schreiben und lesen'),
        stations: [
          logicStation('number', {
            id: 'write',
            title: t(`${n} in BCD`, `${n} im BCD-Code`),
            question: t(`Write ${n} in BCD, ${width} bits.`, `Schreib ${n} im BCD-Code, ${width} Bits.`),
            check: { value: String(n), format },
            placeholder: '0'.repeat(width),
            cards: ['bcd'],
            hints: [
              t('Take the decimal digits one by one.', 'Nimm die Dezimalziffern einzeln.'),
              { text: t('Each digit becomes four bits, leading zeros included.', 'Jede Ziffer wird zu vier Bits, mit führenden Nullen.'), card: 'bcd' },
              t(`$${[...String(n)].join(',\\ ')}$`, `$${[...String(n)].join(',\\ ')}$`),
            ],
            solution: t(`$${n} = ${bcd(n, digits)}$`, `$${n} = ${bcd(n, digits)}$`),
          }),
          logicStation('number', {
            id: 'read',
            title: t('A BCD word read', 'Ein BCD-Wort gelesen'),
            question: t(`Which number is the BCD word $${word}$?`, `Welche Zahl ist das BCD-Wort $${word}$?`),
            check: { value: String(m), format: { base: 10, representation: 'unsigned' }, from: { digits: word, format } },
            placeholder: '0',
            after: ['write'],
            cards: ['bcd'],
            hints: [
              t('Split the word into groups of four bits, from the left.', 'Teil das Wort in Vierergruppen, von links.'),
              { text: t('Each group is one decimal digit.', 'Jede Gruppe ist eine Dezimalziffer.'), card: 'bcd' },
              t(`$${bcd(m, digits)}$`, `$${bcd(m, digits)}$`),
            ],
            solution: t(`$${bcd(m, digits)} = ${m}$`, `$${bcd(m, digits)} = ${m}$`),
          }),
        ],
      },
      {
        title: t('b) Valid or not', 'b) Gültig oder nicht'),
        stations: [
          choiceStation(random, {
            id: 'invalid',
            title: t('No BCD word', 'Kein BCD-Wort'),
            question: t('Which of these bytes is no valid BCD word?', 'Welches dieser Bytes ist kein gültiges BCD-Wort?'),
            right: t(`$${invalid}$`, `$${invalid}$`),
            wrong: valid.map((w) => ({ text: t(`$${w}$`, `$${w}$`), why: t('Both groups are digits from 0 to 9.', 'Beide Gruppen sind Ziffern von 0 bis 9.') })),
            after: ['read'],
            cards: ['bcd'],
            hints: [
              t('Read each group of four as a number.', 'Lies jede Vierergruppe als Zahl.'),
              { text: t('A decimal digit is at most 9, $1001$.', 'Eine Dezimalziffer ist höchstens 9, $1001$.'), card: 'bcd' },
              t('Look for a group from $1010$ to $1111$.', 'Such eine Gruppe von $1010$ bis $1111$.'),
            ],
            solution: t(`$${invalid}$: its group $${inBase(bad, 2, 4)}$ is ${bad}, no digit.`, `$${invalid}$: Seine Gruppe $${inBase(bad, 2, 4)}$ ist ${bad}, keine Ziffer.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [BCD],
  };
}

export const BCD_LESSON = defineGenerator({
  id: 'bcd',
  family: 'D15',
  title: t('BCD code', 'BCD-Code'),
  summary: t('Four bits per decimal digit: numbers written and read in BCD, and words that are none.', 'Vier Bits je Dezimalziffer: Zahlen im BCD-Code geschrieben und gelesen, und Wörter, die keine sind.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeBcd,
});
