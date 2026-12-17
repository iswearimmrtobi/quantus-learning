import { logicStation } from '@sdk/builders';
import { inBase } from '@sdk/bits';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import type { Both } from '@sdk/text';
import { GROUPING, PLACE_VALUES } from '../cards';
import { ANY, INTRO, t } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D9 Binär, oktal, hexadezimal: a word shown in one of the three bases written in the other two,
 * by grouping its bits from the right: four to a hexadecimal digit, three to an octal one.
 */

const NAMES: Record<number, Both> = {
  2: t('binary', 'binär'),
  8: t('octal', 'oktal'),
  16: t('hexadecimal', 'hexadezimal'),
};

/** How many bits one digit of `base` holds. */
const group = (base: number) => (base === 16 ? 4 : base === 8 ? 3 : 1);

/** The digits of `value` in `base` for a word of `bits` bits: as many as its bits need. */
const digitsFor = (value: number, base: number, bits: number) => inBase(value, base, Math.ceil(bits / group(base)));

/** `bits` grouped from the right in groups of `size`, as LaTeX. */
const grouped = (bits: string, size: number) => {
  const padded = bits.padStart(Math.ceil(bits.length / size) * size, '0');
  return padded.match(new RegExp(`.{${size}}`, 'g'))!.join('\\ ');
};

export function makeBinOctHex(random: Random, _given: string, scenario: Scenario): Sheet {
  const { bits } = scenario;
  const value = scenario.value ?? random.int(1 << (bits - 3), (1 << bits) - 1);
  const shown = digitsFor(value, scenario.shown, bits);
  const binary = inBase(value, 2, bits);
  const rwx = [...binary].map((b, k) => (b === '1' ? 'rwx'[k % 3] : '-')).join('');
  const fill = (text: string) => text.replace('{shown}', shown).replace('{rwx}', rwx);
  const station = (id: string, base: number, after?: string) => {
    const digits = digitsFor(value, base, bits);
    const size = group(base);
    const how = base === 2 ? t('Each digit is a group of bits.', 'Jede Ziffer ist eine Gruppe von Bits.') : t(`Group the bits by ${size} from the right.`, `Fass die Bits von rechts zu je ${size} zusammen.`);
    return logicStation('number', {
      id,
      title: t(`In ${NAMES[base].en}`, `${NAMES[base].de[0].toUpperCase()}${NAMES[base].de.slice(1)}`),
      question: t(`Write the word ${NAMES[base].en}, with ${digits.length} digits.`, `Schreib das Wort ${NAMES[base].de}, mit ${digits.length} Ziffern.`),
      check: { value: String(value), format: { base, ...(base === 2 ? { width: bits } : {}), representation: 'unsigned' } },
      placeholder: '0'.repeat(digits.length),
      ...(after ? { after: [after] } : {}),
      cards: ['grouping'],
      hints: [
        t('Write the word in binary first, if it is not.', 'Schreib das Wort erst binär, wenn es das nicht ist.'),
        { text: how, card: 'grouping' },
        t(`$${grouped(binary, size === 1 ? 4 : size)}$`, `$${grouped(binary, size === 1 ? 4 : size)}$`),
      ],
      solution: t(`$(${shown})_{${scenario.shown}} = (${digits})_{${base}}$`, `$(${shown})_{${scenario.shown}} = (${digits})_{${base}}$`),
    });
  };
  const [first, second] = scenario.asked;
  return {
    intro: INTRO,
    scenario: t(fill(scenario.text.en), fill(scenario.text.de)),
    parts: [
      {
        title: t('a) Converting', 'a) Umwandeln'),
        stations: [station('first', first), station('second', second, 'first')],
      },
    ],
    further: [],
    cards: [GROUPING, PLACE_VALUES],
  };
}

export const BIN_OCT_HEX = defineGenerator({
  id: 'bin-oct-hex',
  family: 'D9',
  title: t('Binary, octal, hexadecimal', 'Binär, oktal, hexadezimal'),
  summary: t('Bits grouped by four and by three: a word in hexadecimal, octal and binary.', 'Bits zu viert und zu dritt gruppiert: ein Wort hexadezimal, oktal und binär.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeBinOctHex,
});
