import { logicStation } from '@sdk/builders';
import { canonicalDnf, canonicalKnf, maxtermList, mintermList, ones, randomFunction, zeros } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { MAXTERMS, MINTERMS } from '../cards';
import { INTRO, rowList, t, tex, VARS3 } from '../common';

/**
 * D25 KDNF ↔ KKNF: a function given by its canonical DNF written as its canonical KNF, or the
 * other way round: the rows not listed are the other form's. How many terms the other form has.
 */

export const GIVEN = [
  { id: 'dnf-to-knf', label: t('From the canonical DNF to the KNF', 'Von der kanonischen DNF zur KNF') },
  { id: 'knf-to-dnf', label: t('From the canonical KNF to the DNF', 'Von der kanonischen KNF zur DNF') },
];

export function makeCanonicalSwitch(random: Random, given: string): Sheet {
  const toKnf = given !== 'knf-to-dnf';
  const f = randomFunction(random, { inputs: VARS3, ones: toKnf ? [5, 6] : [2, 3], name: 'f' });
  const [mine, other] = toKnf ? [ones(f), zeros(f)] : [zeros(f), ones(f)];
  const shown = toKnf ? canonicalDnf(f) : canonicalKnf(f);
  const asked = toKnf ? canonicalKnf(f) : canonicalDnf(f);
  const list = toKnf ? mintermList(f) : maxtermList(f);
  const [from, to] = toKnf ? ['DNF', 'KNF'] : ['KNF', 'DNF'];
  const term = toKnf ? t('maxterm', 'Maxterm') : t('minterm', 'Minterm');
  return {
    intro: INTRO,
    scenario: t(`The canonical ${from} of $f(c, b, a)$: $f = ${tex(shown)}$, in short $f = ${list}$.`, `Die kanonische ${from} von $f(c, b, a)$: $f = ${tex(shown)}$, kurz $f = ${list}$.`),
    parts: [
      {
        title: t(`a) The canonical ${to}`, `a) Die kanonische ${to}`),
        stations: [
          logicStation('number', {
            id: 'count',
            title: t(`How many ${term.en}s?`, `Wie viele ${term.de}e?`),
            question: t(`How many ${term.en}s has the canonical ${to} of $f$?`, `Wie viele ${term.de}e hat die kanonische ${to} von $f$?`),
            check: { value: String(other.length), format: { base: 10, representation: 'unsigned' } },
            placeholder: '0',
            cards: [toKnf ? 'maxterms' : 'minterms'],
            hints: [
              t('How many rows has the table of three inputs?', 'Wie viele Zeilen hat die Tabelle mit drei Eingängen?'),
              { text: t(`Every row not in the ${from} is in the ${to}.`, `Jede Zeile, die nicht in der ${from} steht, steht in der ${to}.`), card: toKnf ? 'maxterms' : 'minterms' },
              t(`$8 - ${mine.length}$`, `$8 - ${mine.length}$`),
            ],
            solution: t(`$8 - ${mine.length} = ${other.length}$: the rows ${rowList(other)}.`, `$8 - ${mine.length} = ${other.length}$: die Zeilen ${rowList(other)}.`),
          }),
          logicStation('expression', {
            id: 'other',
            title: t(`$f$ as its canonical ${to}`, `$f$ als kanonische ${to}`),
            question: t(`Write the canonical ${to} of $f$.`, `Schreib die kanonische ${to} von $f$.`),
            check: { function: f, form: toKnf ? 'canonicalKnf' : 'canonicalDnf', example: tex(asked) },
            after: ['count'],
            cards: ['minterms', 'maxterms'],
            hints: [
              t(`Which rows are ${toKnf ? '0' : '1'}?`, `Welche Zeilen sind ${toKnf ? '0' : '1'}?`),
              { text: t(`One ${term.en} for each of them.`, `Ein ${term.de} für jede davon.`), card: toKnf ? 'maxterms' : 'minterms' },
              t(`The rows ${rowList(other)}.`, `Die Zeilen ${rowList(other)}.`),
            ],
            solution: t(`$f = ${tex(asked)}$`, `$f = ${tex(asked)}$`),
          }),
        ],
      },
    ],
    further: [],
    cards: [MINTERMS, MAXTERMS],
  };
}

export const CANONICAL_SWITCH = defineGenerator({
  id: 'canonical-switch',
  family: 'D25',
  title: t('Canonical DNF ↔ KNF', 'KDNF ↔ KKNF'),
  summary: t('The rows a canonical form leaves out are the other’s: one written as the other.', 'Die Zeilen, die eine kanonische Form auslässt, sind die der anderen: eine als die andere.'),
  given: GIVEN,
  make: makeCanonicalSwitch,
});
