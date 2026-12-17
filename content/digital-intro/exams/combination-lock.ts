import type { LogicBit } from '@sdk/checks';
import type { Random } from '@sdk/random';
import { examPart, type ExamGenerator } from '@sdk/exam';
import { essentials, primes } from '@sdk/logic';
import * as coverTable from '../cover-table/generator';
import * as dontCares from '../dont-cares/generator';
import * as qmc from '../quine-mccluskey/generator';

const INPUTS = ['d', 'c', 'b', 'a'];
const NEVER = [10, 11, 12, 13, 14, 15];

/** The digits of the code, and the lock's function: 1 for them, – for the words that are no digit. */
function drawCode(random: Random) {
  for (;;) {
    const digits = random.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, random.int(4, 5)).sort((x, y) => x - y);
    const values: LogicBit[] = Array.from({ length: 16 }, (_, row) => (digits.includes(row) ? '1' : NEVER.includes(row) ? '-' : '0'));
    const f = { inputs: INPUTS, name: 'f', values };
    if (primes(f).length >= 3 && essentials(f).length > 0) return { digits, f };
  }
}

/**
 * Zahlenschloss (design/exercise-types.md § E): a keypad sends each digit in BCD, and a gate
 * lights when it is a digit of the code: a) the KV map with its don't cares (D29), b) the prime
 * implicants by Quine–McCluskey (D31), c) the cover table and a minimal cover (D32).
 */
export const COMBINATION_LOCK: ExamGenerator = {
  id: 'combination-lock',
  title: { en: 'Combination lock', de: 'Zahlenschloss' },
  families: ['D29', 'D31', 'D32'],
  make(random: Random) {
    const { digits, f } = drawCode(random);
    const listed = digits.join(', ');
    const text = {
      en: `A keypad sends the digit pressed in BCD as $d\\,c\\,b\\,a$; the words 10 to 15 never come. $f = 1$ for the digits of the code, ${listed}.`,
      de: `Ein Tastenfeld sendet die gedrückte Ziffer in BCD als $d\\,c\\,b\\,a$; die Wörter 10 bis 15 kommen nie. $f = 1$ bei den Ziffern des Codes, ${listed}.`,
    };
    const a = examPart(
      'a',
      { en: 'Enter $f$ into the KV map, with its don’t cares.', de: 'Tragen Sie $f$ mit seinen Don’t Cares ins KV-Diagramm ein.' },
      dontCares.DONT_CARES_LESSON.sheet(dontCares.makeDontCares(random, 'any', { id: 'lock', inputs: INPUTS, output: 'f', ones: digits, dontCares: NEVER, text })),
      ['fill'],
    );
    const b = examPart(
      'b',
      { en: 'Find the prime implicants of $f$ by Quine–McCluskey.', de: 'Bestimmen Sie die Primimplikanten von $f$ nach Quine–McCluskey.' },
      qmc.QUINE_MCCLUSKEY.sheet(qmc.quineMcCluskeySheet(f)),
      ['table', 'primes'],
    );
    const c = examPart(
      'c',
      { en: 'Pick the essential prime implicants from the cover table, and a minimal cover.', de: 'Bestimmen Sie mit der Überdeckungstabelle die wesentlichen Primimplikanten und eine minimale Überdeckung.' },
      coverTable.COVER_TABLE.sheet(coverTable.coverTableSheet(random, f)),
      ['essentials', 'cover'],
    );
    return {
      id: 'combination-lock',
      title: { en: 'Combination lock', de: 'Zahlenschloss' },
      scenario: {
        en: `A door has a combination lock with a keypad. A gate network checks each digit pressed: ${text.en}`,
        de: `Eine Tür hat ein Zahlenschloss mit Tastenfeld. Ein Gatternetz prüft jede gedrückte Ziffer: ${text.de}`,
      },
      parts: [a, b, c],
    };
  },
};
