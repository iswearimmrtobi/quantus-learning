import { logicStation } from '@sdk/builders';
import { inBase, wordBits } from '@sdk/bits';
import { functionOf, v, xor } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { GRAY, MORE_OPERATORS, TRUTH_TABLE } from '../cards';
import { ANY, choiceStation, INTRO, rowList, t, VARS3 } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D14 Gray-Code: a position written in Gray code and a Gray word read back, one Gray bit of a
 * 3-bit word as a function of the binary bits (a truth table), and why an encoder uses it.
 */
export function makeGray(random: Random, _given: string, scenario: Scenario): Sheet {
  const { width } = scenario;
  const top = 2 ** width;
  const n = random.int(3, top - 1);
  let m = random.int(1, top - 1);
  if (m === n) m = (m + 5) % top || 1;
  const written = wordBits(n, width, 'gray');
  const word = wordBits(m, width, 'gray');
  const binary = inBase(n, 2, width);
  const format = { base: 2, width, representation: 'gray' as const };
  const fill = (text: string) => text.replace('{n}', String(n)).replace('{word}', `$${word}$`);
  // One Gray bit of a 3-bit word: g_1 = c ⊕ b or g_0 = b ⊕ a.
  const [c, b, a] = VARS3.map(v);
  const bit = random.pick([1, 0]);
  const expr = bit === 1 ? xor(c, b) : xor(b, a);
  const g = functionOf(expr, VARS3, `g_${bit}`);
  const ones = g.values.flatMap((x, row) => (x === '1' ? [row] : []));
  return {
    intro: INTRO,
    scenario: t(fill(scenario.text.en), fill(scenario.text.de)),
    parts: [
      {
        title: t('a) Writing and reading', 'a) Schreiben und lesen'),
        stations: [
          logicStation('number', {
            id: 'write',
            title: t(`Position ${n} in Gray code`, `Stellung ${n} im Gray-Code`),
            question: t(`What does the encoder report at position ${n}? ${width} bits.`, `Was meldet der Drehgeber bei Stellung ${n}? ${width} Bits.`),
            check: { value: String(n), format },
            placeholder: '0'.repeat(width),
            cards: ['gray'],
            hints: [
              t(`Write ${n} in binary first.`, `Schreib ${n} zuerst binär.`),
              { text: t('Keep the leftmost bit; each other bit is the XOR with the bit to its left.', 'Behalt das linke Bit; jedes andere Bit ist das XOR mit dem Bit links davon.'), card: 'gray' },
              t(`$${n} = ${binary}_2$`, `$${n} = ${binary}_2$`),
            ],
            solution: t(`$${binary}_2 \\Rightarrow ${written}$ in Gray code.`, `$${binary}_2 \\Rightarrow ${written}$ im Gray-Code.`),
          }),
          logicStation('number', {
            id: 'read',
            title: t('A Gray word read', 'Ein Gray-Wort gelesen'),
            question: t(`Which position is the Gray word $${word}$?`, `Welche Stellung ist das Gray-Wort $${word}$?`),
            check: { value: String(m), format: { base: 10, representation: 'unsigned' }, from: { digits: word, format } },
            placeholder: '0',
            after: ['write'],
            cards: ['gray'],
            hints: [
              t('Turn it into binary first, bit by bit from the left.', 'Mach es zuerst binär, Bit für Bit von links.'),
              { text: t('Each binary bit is the XOR of the Gray bits from the left up to it.', 'Jedes Binärbit ist das XOR der Gray-Bits von links bis zu ihm.'), card: 'gray' },
              t(`In binary: $${inBase(m, 2, width)}_2$`, `Binär: $${inBase(m, 2, width)}_2$`),
            ],
            solution: t(`$${word} = ${inBase(m, 2, width)}_2 = ${m}$`, `$${word} = ${inBase(m, 2, width)}_2 = ${m}$`),
          }),
        ],
      },
      {
        title: t('b) A Gray bit as a function', 'b) Ein Gray-Bit als Funktion'),
        stations: [
          logicStation('truthTable', {
            id: 'bit',
            title: t(`The Gray bit $g_${bit}$`, `Das Gray-Bit $g_${bit}$`),
            question: t(
              `A 3-bit number $c\\,b\\,a$ is turned into Gray code $g_2\\,g_1\\,g_0$. Fill in $g_${bit}$ for every number.`,
              `Eine 3-Bit-Zahl $c\\,b\\,a$ wird in den Gray-Code $g_2\\,g_1\\,g_0$ umgewandelt. Füll $g_${bit}$ für jede Zahl aus.`,
            ),
            check: { function: g },
            after: ['read'],
            cards: ['gray', 'more-operators'],
            hints: [
              t(`Which two binary bits make $g_${bit}$?`, `Welche zwei Binärbits ergeben $g_${bit}$?`),
              { text: t(`$g_${bit}$ is the XOR of its binary bit and the one to its left.`, `$g_${bit}$ ist das XOR seines Binärbits und des Bits links davon.`), card: 'gray' },
              t(`$g_${bit} = ${bit === 1 ? 'c \\oplus b' : 'b \\oplus a'}$`, `$g_${bit} = ${bit === 1 ? 'c \\oplus b' : 'b \\oplus a'}$`),
            ],
            solution: t(`$g_${bit} = 1$ in the rows ${rowList(ones)}.`, `$g_${bit} = 1$ in den Zeilen ${rowList(ones)}.`),
          }),
          choiceStation(random, {
            id: 'why',
            title: t('Why Gray code?', 'Warum Gray-Code?'),
            question: t('Why does an encoder report Gray code and not plain binary?', 'Warum meldet ein Drehgeber Gray-Code und nicht einfach binär?'),
            right: t('From one step to the next only one bit changes, so no wrong number can be read in between.', 'Von einem Schritt zum nächsten ändert sich nur ein Bit, so kann dazwischen keine falsche Zahl gelesen werden.'),
            wrong: [
              { text: t('It needs fewer bits.', 'Er braucht weniger Bits.'), why: t('Gray code has as many bits as binary.', 'Der Gray-Code hat so viele Bits wie binär.') },
              { text: t('It can be added more easily.', 'Man kann damit leichter rechnen.'), why: t('Adding is harder in Gray code; it is made for reading positions.', 'Rechnen ist im Gray-Code schwerer; er ist zum Ablesen von Stellungen gemacht.') },
            ],
            after: ['bit'],
            cards: ['gray'],
            hints: [
              t('What happens between 7 and 8 in binary?', 'Was passiert zwischen 7 und 8 binär?'),
              { text: t('$0111 \\to 1000$: four bits change, never quite at once.', '$0111 \\to 1000$: Vier Bits ändern sich, nie ganz gleichzeitig.'), card: 'gray' },
              t('In Gray code one bit changes per step.', 'Im Gray-Code ändert sich ein Bit je Schritt.'),
            ],
            solution: t('One bit per step: an encoder between two steps reads one of the two.', 'Ein Bit je Schritt: Ein Drehgeber zwischen zwei Schritten liest einen der beiden.'),
          }),
        ],
      },
    ],
    further: [],
    cards: [GRAY, TRUTH_TABLE, MORE_OPERATORS],
  };
}

export const GRAY_LESSON = defineGenerator({
  id: 'gray',
  family: 'D14',
  title: t('Gray code', 'Gray-Code'),
  summary: t('One bit per step: positions written and read in Gray code, a Gray bit as XOR.', 'Ein Bit je Schritt: Stellungen im Gray-Code geschrieben und gelesen, ein Gray-Bit als XOR.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeGray,
});
