import { logicStation } from '@sdk/builders';
import { ones, primes, randomFunction, rowsOf, termOf, type Pattern } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { IMPLICANTS, KV_BLOCKS } from '../cards';
import { choiceStation, INTRO, math, t, VARS3, VARS4 } from '../common';

/**
 * D30 Implikanten und Primimplikanten: which of three products is a prime implicant (another is
 * an implicant that can grow, another no implicant), and all prime implicants listed.
 */

export const GIVEN = [
  { id: 'three', label: t('Three inputs', 'Drei Eingänge') },
  { id: 'four', label: t('Four inputs', 'Vier Eingänge') },
];

/** Every pattern over `n` inputs. */
const patterns = (n: number): Pattern[] => {
  const all: Pattern[] = [''];
  for (let k = 0; k < n; k++) all.splice(0, all.length, ...all.flatMap((p) => [`${p}0`, `${p}1`, `${p}-`]));
  return all;
};

export function makeImplicants(random: Random, given: string): Sheet {
  const inputs = given === 'four' ? VARS4 : VARS3;
  const n = inputs.length;
  let f = randomFunction(random, { inputs, ones: n === 4 ? [6, 9] : [3, 5], minPrimes: 3, name: 'f' });
  // An implicant that is not prime: one of a prime's rows, if some prime has more than one.
  for (let attempt = 0; attempt < 50 && !primes(f).some((p) => p.includes('-')); attempt++) f = randomFunction(random, { inputs, ones: n === 4 ? [6, 9] : [3, 5], minPrimes: 3, name: 'f' });
  const all = primes(f);
  const prime = random.pick(all);
  const grown = random.pick(all.filter((p) => p.includes('-')));
  const small = random.pick(rowsOf(grown)).toString(2).padStart(n, '0');
  const isImplicant = (p: Pattern) => rowsOf(p).every((row) => f.values[row] !== '0');
  const none = random.pick(patterns(n).filter((p) => p.replace(/-/g, '').length >= 2 && !isImplicant(p)));
  const zero = rowsOf(none).find((row) => f.values[row] === '0')!;
  const term = (p: Pattern) => math(termOf(p, inputs));
  const listed = all.map(term).join(', ');
  return {
    intro: INTRO,
    scenario: t(
      `A function $f$ of ${inputs.map((x) => `$${x}$`).join(', ')}, given by its KV map in the figure. It is 1 in the rows ${ones(f).join(', ')}.`,
      `Eine Funktion $f$ von ${inputs.map((x) => `$${x}$`).join(', ')}, durch ihr KV-Diagramm im Bild gegeben. Sie ist 1 in den Zeilen ${ones(f).join(', ')}.`,
    ),
    logic: { kind: 'logic', show: 'kmap', function: f, caption: t('The KV map of $f$.', 'Das KV-Diagramm von $f$.') },
    parts: [
      {
        title: t('a) Implicant or prime', 'a) Implikant oder prim'),
        stations: [
          choiceStation(random, {
            id: 'prime',
            title: t('Which is a prime implicant?', 'Welches ist ein Primimplikant?'),
            question: t('Which of these products is a prime implicant of $f$?', 'Welches dieser Produkte ist ein Primimplikant von $f$?'),
            right: t(term(prime), term(prime)),
            wrong: [
              ...(small !== prime ? [{ text: t(term(small), term(small)), why: t(`An implicant, but not prime: it grows into ${term(grown)}.`, `Ein Implikant, aber nicht prim: Er wächst zu ${term(grown)}.`) }] : []),
              { text: t(term(none), term(none)), why: t(`No implicant: it is 1 in row ${zero}, where $f$ is 0.`, `Kein Implikant: Er ist 1 in Zeile ${zero}, wo $f$ 0 ist.`) },
            ],
            cards: ['implicants', 'kv-blocks'],
            hints: [
              t('Which cells does each product cover in the map?', 'Welche Zellen deckt jedes Produkt im Diagramm ab?'),
              { text: t('An implicant covers 1s only; a prime one cannot grow without covering a 0.', 'Ein Implikant deckt nur 1en ab; ein primer kann nicht wachsen, ohne eine 0 abzudecken.'), card: 'implicants' },
              t('Try dropping one literal: does the block still cover 1s only?', 'Lass ein Literal weg: Deckt der Block dann noch nur 1en ab?'),
            ],
            solution: t(`${term(prime)}: its block covers 1s only and cannot grow.`, `${term(prime)}: Sein Block deckt nur 1en ab und kann nicht wachsen.`),
          }),
        ],
      },
      {
        title: t('b) All prime implicants', 'b) Alle Primimplikanten'),
        stations: [
          logicStation('terms', {
            id: 'primes',
            title: t('Every prime implicant', 'Jeder Primimplikant'),
            question: t('List all prime implicants of $f$, one product per field.', 'Gib alle Primimplikanten von $f$ an, ein Produkt je Feld.'),
            check: { function: f, form: 'dnf', asked: 'primes' },
            after: ['prime'],
            cards: ['implicants', 'kv-blocks'],
            hints: [
              t('Draw every largest block over the 1s, also those that overlap.', 'Zeichne jeden größten Block über den 1en, auch die, die sich überlappen.'),
              { text: t('Each 1 lies in at least one; some lie in several.', 'Jede 1 liegt in mindestens einem; manche in mehreren.'), card: 'implicants' },
              t(`There are ${all.length}.`, `Es sind ${all.length}.`),
            ],
            solution: t(`The prime implicants: ${listed}.`, `Die Primimplikanten: ${listed}.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [IMPLICANTS, KV_BLOCKS],
  };
}

export const IMPLICANTS_LESSON = defineGenerator({
  id: 'implicants',
  family: 'D30',
  title: t('Implicants and prime implicants', 'Implikanten und Primimplikanten'),
  summary: t('Blocks over 1s that cannot grow: every prime implicant of a function.', 'Blöcke über 1en, die nicht wachsen können: jeder Primimplikant einer Funktion.'),
  given: GIVEN,
  make: makeImplicants,
});
