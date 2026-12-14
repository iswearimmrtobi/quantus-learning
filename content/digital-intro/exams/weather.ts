import type { Random } from '@sdk/random';
import { examPart, type ExamGenerator } from '@sdk/exam';
import * as binOctHex from '../bin-oct-hex/generator';
import * as signed from '../signed/generator';
import * as twos from '../twos-arithmetic/generator';

/**
 * Wetterstation (design/exercise-types.md § E): a frosty temperature sent as one byte in
 * hexadecimal: a) the byte in binary (D9), b) its value in two's complement (D12), c) the
 * calibration offset added in bits, with the overflow flag (D13).
 */
export const WEATHER: ExamGenerator = {
  id: 'weather',
  title: { en: 'Weather station', de: 'Wetterstation' },
  families: ['D9', 'D12', 'D13'],
  make(random: Random) {
    const temperature = random.int(-40, -5);
    const byte = temperature & 0xff;
    const offset = random.int(2, 6);
    const exactly = (value: number) => ({ from: value, to: value, step: 1 });
    const a = examPart(
      'a',
      { en: 'Write the byte the sensor sent in binary.', de: 'Schreiben Sie das Byte, das der Sensor gesendet hat, binär.' },
      binOctHex.BIN_OCT_HEX.sheet(
        binOctHex.makeBinOctHex(random, 'any', {
          id: 'weather',
          bits: 8,
          shown: 16,
          asked: [2, 8],
          value: byte,
          text: { en: 'The station’s outdoor sensor sent the byte $({shown})_{16}$.', de: 'Der Außensensor der Station hat das Byte $({shown})_{16}$ gesendet.' },
        }),
      ),
      ['first'],
    );
    const b = examPart(
      'b',
      { en: 'The sensor sends whole degrees Celsius in two’s complement. Which temperature did it send?', de: 'Der Sensor sendet ganze Grad Celsius im Zweierkomplement. Welche Temperatur hat er gesendet?' },
      signed.SIGNED_LESSON.sheet(
        signed.makeSigned(random, 'twosComplement', {
          id: 'weather',
          width: 8,
          negative: exactly(-temperature),
          read: exactly(temperature),
          text: { en: 'The reading arrives as the word {word}.', de: 'Der Messwert kommt als Wort {word} an.' },
        }),
      ),
      ['read'],
    );
    const c = examPart(
      'c',
      {
        en: `The sensor reads ${offset} K too low: the station adds ${offset} in bits. Add, and say whether the result can be trusted.`,
        de: `Der Sensor misst ${offset} K zu wenig: Die Station addiert ${offset} in Bits. Addieren Sie und geben Sie an, ob das Ergebnis stimmt.`,
      },
      twos.TWOS_ARITHMETIC.sheet(
        twos.makeTwosArithmetic(random, 'any', {
          id: 'weather',
          width: 8,
          operation: 'add',
          value: exactly(temperature),
          change: exactly(offset),
          text: { en: 'The station corrects the reading of {a} °C by {b} K, in one two’s complement byte.', de: 'Die Station korrigiert den Messwert {a} °C um {b} K, in einem Byte im Zweierkomplement.' },
        }),
      ),
      ['row', 'value', 'overflow'],
    );
    return {
      id: 'weather',
      title: { en: 'Weather station', de: 'Wetterstation' },
      scenario: {
        en: 'A small weather station in the garden gets its outdoor temperature from a sensor over a radio link, one byte per reading. It is a frosty night.',
        de: 'Eine kleine Wetterstation im Garten bekommt ihre Außentemperatur per Funk von einem Sensor, ein Byte je Messwert. Es ist eine frostige Nacht.',
      },
      parts: [a, b, c],
    };
  },
};
