import { logicStation } from '@sdk/builders';
import { mintermList, primes, randomFunction, termOf } from '@sdk/logic';
import type { LogicFunction } from '@sdk/checks';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { DONT_CARES, IMPLICANTS, QMC } from '../cards';
import { ANY, INTRO, math, t, VARS4 } from '../common';

/**
 * D31 Quine–McCluskey: the table of a function of four inputs with don't cares, round by round,
 * and the prime implicants read from the patterns never ticked.
 */
export function makeQuineMcCluskey(random: Random): Sheet {
  return quineMcCluskeySheet(randomFunction(random, { inputs: VARS4, ones: [5, 7], dontCares: 2, minPrimes: 3, name: 'f' }));
}

/** The sheet for the function `f` of $d, c, b, a$. */
export function quineMcCluskeySheet(f: LogicFunction): Sheet {
  const all = primes(f);
  const listed = all.map((p) => `$${p.replace(/-/g, '\\text{-}')}$ ${math(termOf(p, VARS4))}`).join(', ');
  return {
    intro: INTRO,
    scenario: t(
      `A function of four inputs $d, c, b, a$ with don’t cares: $f = ${mintermList(f)}$.`,
      `Eine Funktion von vier Eingängen $d, c, b, a$ mit Don’t Cares: $f = ${mintermList(f)}$.`,
    ),
    parts: [
      {
        title: t('a) The table', 'a) Die Tabelle'),
        stations: [
          logicStation('qmcTable', {
            id: 'table',
            title: t('Round by round', 'Runde für Runde'),
            question: t(
              'Fill in the Quine–McCluskey table: in round 1 the pattern of every 1 and don’t care in its group (its number of 1s); then each round the patterns that combine, and a tick at those that did.',
              'Füll die Quine–McCluskey-Tabelle aus: in Runde 1 das Muster jeder 1 und jedes Don’t Care in seiner Gruppe (seiner Anzahl an 1en); dann je Runde die Muster, die sich zusammenfassen lassen, und einen Haken an denen, die es taten.',
            ),
            check: { function: f },
            cards: ['qmc', 'dont-cares'],
            hints: [
              t('Round 1: the don’t cares go in too.', 'Runde 1: Die Don’t Cares kommen mit hinein.'),
              { text: t('Only neighbouring groups can combine, and only patterns with – in the same places.', 'Nur benachbarte Gruppen können sich zusammenfassen, und nur Muster mit – an denselben Stellen.'), card: 'qmc' },
              t('A pattern made twice is written once.', 'Ein Muster, das zweimal entsteht, wird einmal geschrieben.'),
            ],
            solution: t(`The patterns never ticked: ${all.map((p) => `$${p.replace(/-/g, '\\text{-}')}$`).join(', ')}.`, `Die nie abgehakten Muster: ${all.map((p) => `$${p.replace(/-/g, '\\text{-}')}$`).join(', ')}.`),
          }),
        ],
      },
      {
        title: t('b) The prime implicants', 'b) Die Primimplikanten'),
        stations: [
          logicStation('terms', {
            id: 'primes',
            title: t('Read off the primes', 'Die Primimplikanten ablesen'),
            question: t('List the prime implicants: the patterns never ticked, each written as a product.', 'Gib die Primimplikanten an: die nie abgehakten Muster, jedes als Produkt geschrieben.'),
            check: { function: f, form: 'dnf', asked: 'primes' },
            after: ['table'],
            cards: ['implicants', 'qmc'],
            hints: [
              t('Which patterns have no tick?', 'Welche Muster haben keinen Haken?'),
              { text: t('A 1 in a pattern is the input, a 0 the input negated, a – leaves it out.', 'Eine 1 im Muster ist der Eingang, eine 0 der negierte Eingang, ein – lässt ihn weg.'), card: 'qmc' },
              t(`There are ${all.length}.`, `Es sind ${all.length}.`),
            ],
            solution: t(`The prime implicants: ${listed}.`, `Die Primimplikanten: ${listed}.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [QMC, IMPLICANTS, DONT_CARES],
  };
}

export const QUINE_MCCLUSKEY = defineGenerator({
  id: 'quine-mccluskey',
  family: 'D31',
  title: t('Quine–McCluskey', 'Quine–McCluskey'),
  summary: t('Patterns combined round by round: the prime implicants without a map.', 'Muster Runde für Runde zusammengefasst: die Primimplikanten ohne Diagramm.'),
  given: ANY,
  make: makeQuineMcCluskey,
});
