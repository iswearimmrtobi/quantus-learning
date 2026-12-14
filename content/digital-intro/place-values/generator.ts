import { logicStation } from '@sdk/builders';
import { inBase } from '@sdk/bits';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { drawn } from '@sdk/scenarios';
import { PLACE_VALUES } from '../cards';
import { ANY, choiceStation, INTRO, t } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D7 Stellenwertsysteme: what a place is worth in base B, a number in that base read into
 * decimal, and counted on by one in its own base.
 */
export function makePlaceValues(random: Random, _given: string, scenario: Scenario): Sheet {
  const { base, places } = scenario;
  const value = drawn(random, scenario.values);
  const digits = inBase(value, base, places);
  const next = inBase(value + 1, base, places);
  const fill = (text: string) => text.replace('{digits}', digits);
  const top = places - 1;
  const terms = [...digits].map((d, k) => `${parseInt(d, base)} \\cdot ${base}^{${top - k}}`).join(' + ');
  const format = { base, representation: 'unsigned' as const };
  return {
    intro: INTRO,
    scenario: t(`${fill(scenario.text.en)} ${scenario.next.en}`, `${fill(scenario.text.de)} ${scenario.next.de}`),
    parts: [
      {
        title: t('a) Place values', 'a) Stellenwerte'),
        stations: [
          choiceStation(random, {
            id: 'place',
            title: t('The leftmost digit', 'Die linke Ziffer'),
            question: t(`What is one unit of the leftmost of the ${places} digits worth?`, `Wie viel ist eine Einheit der linken der ${places} Ziffern wert?`),
            right: t(`$${base}^{${top}} = ${base ** top}$`, `$${base}^{${top}} = ${base ** top}$`),
            wrong: [
              { text: t(`$${base} \\cdot ${top} = ${base * top}$`, `$${base} \\cdot ${top} = ${base * top}$`), why: t('Each place is worth $B$ times the one to its right: a power, not a product.', 'Jede Stelle ist $B$-mal so viel wert wie die rechts daneben: eine Potenz, kein Produkt.') },
              { text: t(`$${base}^{${places}} = ${base ** places}$`, `$${base}^{${places}} = ${base ** places}$`), why: t('The rightmost place is $B^0 = 1$: count the places from 0.', 'Die rechte Stelle ist $B^0 = 1$: Zähl die Stellen ab 0.') },
              { text: t(`$10^{${top}} = ${10 ** top}$`, `$10^{${top}} = ${10 ** top}$`), why: t(`That is decimal; here the base is ${base}.`, `Das ist dezimal; hier ist die Basis ${base}.`) },
            ].filter((w) => !w.text.en.endsWith(`= ${base ** top}$`)),
            cards: ['place-values'],
            hints: [
              t('What is the rightmost place worth?', 'Was ist die rechte Stelle wert?'),
              { text: t('Each place to the left is worth $B$ times more.', 'Jede Stelle weiter links ist $B$-mal so viel wert.'), card: 'place-values' },
              t(`The places are worth $${base}^0, ${base}^1, \\ldots$ from the right.`, `Die Stellen sind von rechts $${base}^0, ${base}^1, \\ldots$ wert.`),
            ],
            solution: t(`$${base}^{${top}} = ${base ** top}$`, `$${base}^{${top}} = ${base ** top}$`),
          }),
        ],
      },
      {
        title: t('b) Reading it', 'b) Ablesen'),
        stations: [
          logicStation('number', {
            id: 'decimal',
            title: t('In decimal', 'Dezimal'),
            question: t(`What is $(${digits})_{${base}}$ in decimal?`, `Was ist $(${digits})_{${base}}$ dezimal?`),
            check: { value: String(value), format: { base: 10, representation: 'unsigned' }, from: { digits, format } },
            placeholder: '0',
            after: ['place'],
            cards: ['place-values'],
            hints: [
              t('Multiply each digit by its place value.', 'Multipliziere jede Ziffer mit ihrem Stellenwert.'),
              { text: t('A letter digit is 10 for A up to 15 for F.', 'Eine Buchstabenziffer ist 10 für A bis 15 für F.'), card: 'place-values' },
              t(`$${terms}$`, `$${terms}$`),
            ],
            solution: t(`$${terms} = ${value}$`, `$${terms} = ${value}$`),
          }),
          logicStation('number', {
            id: 'next',
            title: t('One more', 'Eins weiter'),
            question: t(`Write the next number, $${value + 1}$, in base ${base} with ${places} digits.`, `Schreib die nächste Zahl, $${value + 1}$, zur Basis ${base} mit ${places} Ziffern.`),
            check: { value: String(value + 1), format },
            placeholder: '0'.repeat(places),
            after: ['decimal'],
            cards: ['place-values'],
            hints: [
              t('Add 1 to the rightmost digit.', 'Zähl zur rechten Ziffer 1 dazu.'),
              { text: t(`A digit that would reach ${base} becomes 0 and carries 1 to the left.`, `Eine Ziffer, die ${base} erreichen würde, wird 0 und gibt 1 nach links weiter.`), card: 'place-values' },
              t(`$(${next})_{${base}}$`, `$(${next})_{${base}}$`),
            ],
            solution: t(`$(${digits})_{${base}} + 1 = (${next})_{${base}}$`, `$(${digits})_{${base}} + 1 = (${next})_{${base}}$`),
          }),
        ],
      },
    ],
    further: [],
    cards: [PLACE_VALUES],
  };
}

export const PLACE_VALUES_LESSON = defineGenerator({
  id: 'place-values',
  family: 'D7',
  title: t('Positional number systems', 'Stellenwertsysteme'),
  summary: t('What a place is worth in base B: a number read into decimal and counted on.', 'Was eine Stelle zur Basis B wert ist: eine Zahl dezimal gelesen und weitergezählt.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makePlaceValues,
});
