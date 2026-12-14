import { logicStation } from '@sdk/builders';
import { inBase } from '@sdk/bits';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { drawn } from '@sdk/scenarios';
import { DIVISION, PLACE_VALUES } from '../cards';
import { ANY, INTRO, orderStation, t } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D8 Von dezimal in eine Basis B: the steps of the division method put in order, then a decimal
 * value written in base B with the digits the device takes.
 */

/** The divisions of `value` by `base`, down to quotient 0, as LaTeX lines. */
function divisions(value: number, base: number): string[] {
  const lines: string[] = [];
  for (let n = value; n > 0; n = Math.floor(n / base)) lines.push(`${n} : ${base} = ${Math.floor(n / base)} \\text{ R } ${inBase(n % base, base)}`);
  return lines;
}

export function makeToBase(random: Random, _given: string, scenario: Scenario): Sheet {
  const { base, places } = scenario;
  const value = drawn(random, scenario.values);
  const digits = inBase(value, base, places);
  const steps = divisions(value, base);
  const format = { base, ...(scenario.width ? { width: scenario.width } : {}), representation: 'unsigned' as const };
  return {
    intro: INTRO,
    scenario: t(scenario.text.en.replace('{value}', String(value)), scenario.text.de.replace('{value}', String(value))),
    parts: [
      {
        title: t('a) The method', 'a) Das Verfahren'),
        stations: [
          orderStation(random, {
            id: 'order',
            title: t('Dividing by the base', 'Durch die Basis teilen'),
            question: t('Put the steps of the division method in order.', 'Bring die Schritte des Divisionsverfahrens in die richtige Reihenfolge.'),
            steps: [
              { id: 'divide', text: t('Divide the number by the base: the remainder is the rightmost digit.', 'Teile die Zahl durch die Basis: Der Rest ist die rechte Ziffer.') },
              { id: 'again', text: t('Divide the quotient by the base again: the remainder is the next digit to the left.', 'Teile den Quotienten wieder durch die Basis: Der Rest ist die nächste Ziffer links davon.') },
              { id: 'stop', text: t('Stop when the quotient is 0.', 'Hör auf, wenn der Quotient 0 ist.') },
              { id: 'read', text: t('Read the remainders from the last to the first, filled up with zeros in front.', 'Lies die Reste vom letzten zum ersten, vorne mit Nullen aufgefüllt.') },
            ],
            cards: ['division'],
            hints: [
              t('Which digit does the first division give?', 'Welche Ziffer liefert die erste Division?'),
              { text: t('The first remainder is the ones: the rightmost digit.', 'Der erste Rest sind die Einer: die rechte Ziffer.'), card: 'division' },
              t('Divide, divide again, stop, read backwards.', 'Teilen, wieder teilen, aufhören, rückwärts lesen.'),
            ],
            solution: t('Divide, divide the quotient again, stop at 0, read the remainders backwards.', 'Teilen, den Quotienten wieder teilen, bei 0 aufhören, die Reste rückwärts lesen.'),
          }),
        ],
      },
      {
        title: t('b) The number', 'b) Die Zahl'),
        stations: [
          logicStation('number', {
            id: 'digits',
            title: t(`${value} in base ${base}`, `${value} zur Basis ${base}`),
            question: t(`Write ${value} in base ${base} with ${places} digits.`, `Schreib ${value} zur Basis ${base} mit ${places} Ziffern.`),
            check: { value: String(value), format },
            placeholder: '0'.repeat(places),
            after: ['order'],
            cards: ['division', 'place-values'],
            hints: [
              t(`Divide ${value} by ${base}: what is left over?`, `Teile ${value} durch ${base}: Was bleibt übrig?`),
              { text: t('Go on with the quotient until it is 0.', 'Mach mit dem Quotienten weiter, bis er 0 ist.'), card: 'division' },
              t(`$${steps.join(',\\quad ')}$`, `$${steps.join(',\\quad ')}$`),
            ],
            solution: t(`$${value} = (${digits})_{${base}}$`, `$${value} = (${digits})_{${base}}$`),
          }),
        ],
      },
    ],
    further: [],
    cards: [DIVISION, PLACE_VALUES],
  };
}

export const TO_BASE = defineGenerator({
  id: 'to-base',
  family: 'D8',
  title: t('Decimal to base B', 'Von dezimal in eine Basis B'),
  summary: t('Dividing by the base: a decimal value in hexadecimal, binary or octal.', 'Durch die Basis teilen: ein Dezimalwert hexadezimal, binär oder oktal.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeToBase,
});
