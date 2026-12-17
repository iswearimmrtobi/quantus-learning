import { logicStation } from '@sdk/builders';
import { inBase, wordBits } from '@sdk/bits';
import type { Representation } from '@sdk/checks';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { drawn } from '@sdk/scenarios';
import type { Both } from '@sdk/text';
import { SIGNED } from '../cards';
import { choiceStation, INTRO, SIGNED_DECIMAL, t } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D12 Vorzeichen: VB, 1K, 2K: a negative value written in the representation of the variant, a
 * word read back, and the range and the zeros of that representation.
 */

type Signed = Extract<Representation, 'signMagnitude' | 'onesComplement' | 'twosComplement'>;

export const GIVEN = [
  { id: 'signMagnitude', label: t('Sign and magnitude (VB)', 'Vorzeichen und Betrag (VB)') },
  { id: 'onesComplement', label: t('Ones’ complement (1K)', 'Einerkomplement (1K)') },
  { id: 'twosComplement', label: t('Two’s complement (2K)', 'Zweierkomplement (2K)') },
];

const NAMES: Record<Signed, Both> = {
  signMagnitude: t('sign and magnitude', 'Vorzeichen und Betrag'),
  onesComplement: t('ones’ complement', 'Einerkomplement'),
  twosComplement: t('two’s complement', 'Zweierkomplement'),
};

/** How a negative number is written, step by step, for the hints. */
const HOW: Record<Signed, Both> = {
  signMagnitude: t('Write the magnitude in the bits after the first, and 1 in front for minus.', 'Schreib den Betrag in die Bits nach dem ersten und davor 1 für minus.'),
  onesComplement: t('Write the positive number, then turn every bit over.', 'Schreib die positive Zahl, dann dreh jedes Bit um.'),
  twosComplement: t('Write the positive number, turn every bit over, then add 1.', 'Schreib die positive Zahl, dreh jedes Bit um, dann zähl 1 dazu.'),
};

export function makeSigned(random: Random, given: string, scenario: Scenario): Sheet {
  const representation = given as Signed;
  const { width } = scenario;
  const n = -drawn(random, scenario.negative);
  let r = drawn(random, scenario.read);
  if (r === 0) r = -1;
  const written = wordBits(n, width, representation);
  const word = wordBits(r, width, representation);
  const positive = inBase(-n, 2, width);
  const format = { base: 2, width, representation };
  const name = NAMES[representation];
  const half = 2 ** (width - 1);
  const twos = representation === 'twosComplement';
  const low = twos ? -half : -(half - 1);
  const fill = (text: string) => text.replace('{n}', String(n)).replace('{word}', `$${word}_2$`);
  return {
    intro: INTRO,
    scenario: t(`${fill(scenario.text.en)} It uses ${name.en}.`, `${fill(scenario.text.de)} Er verwendet ${name.de}.`),
    parts: [
      {
        title: t('a) Writing and reading', 'a) Schreiben und lesen'),
        stations: [
          logicStation('number', {
            id: 'write',
            title: t(`${n} in ${width} bits`, `${n} in ${width} Bits`),
            question: t(`Write ${n} in ${name.en} with ${width} bits.`, `Schreib ${n} im ${name.de} mit ${width} Bits.`),
            check: { value: String(n), format },
            placeholder: '0'.repeat(width),
            cards: ['signed'],
            hints: [
              t(`What is ${-n} in binary, with ${width} bits?`, `Was ist ${-n} binär, mit ${width} Bits?`),
              { text: HOW[representation], card: 'signed' },
              t(`$${-n} = ${positive}_2$`, `$${-n} = ${positive}_2$`),
            ],
            solution: t(`$${n} = ${written}_2$ in ${name.en}.`, `$${n} = ${written}_2$ im ${name.de}.`),
          }),
          logicStation('number', {
            id: 'read',
            title: t('A word read back', 'Ein Wort zurückgelesen'),
            question: t(`What value is the word $${word}_2$ in ${name.en}? With its sign.`, `Welcher Wert ist das Wort $${word}_2$ im ${name.de}? Mit Vorzeichen.`),
            check: { value: String(r), format: SIGNED_DECIMAL, from: { digits: word, format } },
            placeholder: '0',
            after: ['write'],
            cards: ['signed'],
            hints: [
              t('Look at the leftmost bit first: is the number negative?', 'Schau zuerst auf das linke Bit: Ist die Zahl negativ?'),
              { text: twos ? t(`In two’s complement the leftmost bit is worth $-${half}$; add the others as usual.`, `Im Zweierkomplement ist das linke Bit $-${half}$ wert; die anderen zählst du wie üblich dazu.`) : t('If it is negative, undo the way it was written to find the magnitude.', 'Wenn sie negativ ist, mach rückgängig, wie sie geschrieben wurde, um den Betrag zu finden.'), card: 'signed' },
              t(`The word is ${r < 0 ? 'negative' : 'positive'}.`, `Das Wort ist ${r < 0 ? 'negativ' : 'positiv'}.`),
            ],
            solution: t(`$${word}_2 = ${r}$`, `$${word}_2 = ${r}$`),
          }),
        ],
      },
      {
        title: t('b) The representation', 'b) Die Darstellung'),
        stations: [
          choiceStation(random, {
            id: 'range',
            title: t('Its range', 'Ihr Bereich'),
            question: t(`Which values fit into ${width} bits in ${name.en}?`, `Welche Werte passen in ${width} Bits im ${name.de}?`),
            right: t(`$${low}$ to $${half - 1}$`, `$${low}$ bis $${half - 1}$`),
            wrong: [
              { text: t(`$0$ to $${2 * half - 1}$`, `$0$ bis $${2 * half - 1}$`), why: t('That is unsigned: no negative numbers.', 'Das ist vorzeichenlos: keine negativen Zahlen.') },
              twos
                ? { text: t(`$${-(half - 1)}$ to $${half - 1}$`, `$${-(half - 1)}$ bis $${half - 1}$`), why: t('Two’s complement has one zero only: one more negative number fits.', 'Das Zweierkomplement hat nur eine Null: Eine negative Zahl mehr passt hinein.') }
                : { text: t(`$${-half}$ to $${half - 1}$`, `$${-half}$ bis $${half - 1}$`), why: t('That is two’s complement; here zero takes two words.', 'Das ist das Zweierkomplement; hier braucht die Null zwei Wörter.') },
              { text: t(`$${-half}$ to $${half}$`, `$${-half}$ bis $${half}$`), why: t(`That would be ${2 * half + 1} values; ${width} bits have ${2 * half} words.`, `Das wären ${2 * half + 1} Werte; ${width} Bits haben ${2 * half} Wörter.`) },
            ],
            after: ['read'],
            cards: ['signed'],
            hints: [
              t(`How many words have ${width} bits?`, `Wie viele Wörter haben ${width} Bits?`),
              { text: t('How many of them are zero?', 'Wie viele davon sind null?'), card: 'signed' },
              twos ? t('One zero: one more negative than positive numbers.', 'Eine Null: eine negative Zahl mehr als positive.') : t('Two zeros: as many negative as positive numbers.', 'Zwei Nullen: gleich viele negative wie positive Zahlen.'),
            ],
            solution: t(`From $${low}$ to $${half - 1}$.`, `Von $${low}$ bis $${half - 1}$.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [SIGNED],
  };
}

export const SIGNED_LESSON = defineGenerator({
  id: 'signed',
  family: 'D12',
  title: t('Signed numbers: VB, 1K, 2K', 'Vorzeichen: VB, 1K, 2K'),
  summary: t('Negative numbers in sign and magnitude, ones’ and two’s complement.', 'Negative Zahlen in Vorzeichen und Betrag, Einer- und Zweierkomplement.'),
  given: GIVEN,
  scenarios: SCENARIOS,
  make: makeSigned,
});
