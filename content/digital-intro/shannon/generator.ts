import { logicStation } from '@sdk/builders';
import type { LogicFunction } from '@sdk/checks';
import { minimalForm, ones, randomFunction } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { SHANNON, TRUTH_TABLE } from '../cards';
import { INTRO, rowList, t, tex, VARS3 } from '../common';

/**
 * D35 Shannon-Entwicklung: a function split at one input: its two cofactors read from its table,
 * and the expansion written with them.
 */

export const GIVEN = [
  { id: 'first', label: t('At the first input', 'Am ersten Eingang') },
  { id: 'other', label: t('At another input', 'An einem anderen Eingang') },
];

/** The cofactor of `f` with input `k` set to `bit`: a function of the other inputs. */
function cofactor(f: LogicFunction, k: number, bit: 0 | 1, name: string): LogicFunction {
  const n = f.inputs.length;
  const shift = n - 1 - k;
  const values = f.values.filter((_, row) => ((row >> shift) & 1) === bit);
  return { inputs: f.inputs.filter((_, j) => j !== k), name, values };
}

export function makeShannon(random: Random, given: string): Sheet {
  const k = given === 'other' ? random.int(1, 2) : 0;
  const x = VARS3[k];
  let f = randomFunction(random, { inputs: VARS3, ones: [3, 5], name: 'f' });
  // Two cofactors that are neither constant nor equal: something to read in each.
  const nonTrivial = (g: LogicFunction) => {
    const [f0, f1] = [cofactor(g, k, 0, 'f_0'), cofactor(g, k, 1, 'f_1')];
    return [f0, f1].every((h) => h.values.includes('1') && h.values.includes('0')) && f0.values.join('') !== f1.values.join('');
  };
  for (let attempt = 0; attempt < 200 && !nonTrivial(f); attempt++) f = randomFunction(random, { inputs: VARS3, ones: [3, 5], name: 'f' });
  const f0 = cofactor(f, k, 0, `f_{${x}=0}`);
  const f1 = cofactor(f, k, 1, `f_{${x}=1}`);
  const [e0, e1] = [minimalForm(f0), minimalForm(f1)];
  const expansion = `\\lnot ${x} \\land (${tex(e0)}) \\lor ${x} \\land (${tex(e1)})`;
  const rowsAt = (bit: number) => [0, 1, 2, 3, 4, 5, 6, 7].filter((row) => ((row >> (2 - k)) & 1) === bit);
  const others = VARS3.filter((_, j) => j !== k).map((y) => `$${y}$`).join(', ');
  const cofactorStation = (id: string, g: LogicFunction, bit: 0 | 1, after: string | undefined) =>
    logicStation('truthTable', {
      id,
      title: t(`The cofactor $f_{${x}=${bit}}$`, `Der Kofaktor $f_{${x}=${bit}}$`),
      question: t(`Fill in $f_{${x}=${bit}}$, a function of ${others}: $f$ with $${x} = ${bit}$.`, `Füll $f_{${x}=${bit}}$ aus, eine Funktion von ${others}: $f$ mit $${x} = ${bit}$.`),
      check: { function: g },
      ...(after ? { after: [after] } : {}),
      cards: ['shannon', 'truth-table'],
      hints: [
        t(`Which rows of $f$ have $${x} = ${bit}$?`, `Welche Zeilen von $f$ haben $${x} = ${bit}$?`),
        { text: t('Copy their values in their order.', 'Übertrag ihre Werte in ihrer Reihenfolge.'), card: 'shannon' },
        t(`The rows ${rowList(rowsAt(bit))} of $f$.`, `Die Zeilen ${rowList(rowsAt(bit))} von $f$.`),
      ],
      solution: t(`$f_{${x}=${bit}}$ is 1 in its rows ${rowList(ones(g))}.`, `$f_{${x}=${bit}}$ ist 1 in seinen Zeilen ${rowList(ones(g))}.`),
    });
  return {
    intro: INTRO,
    scenario: t(
      `$f(c, b, a)$ is 1 in the rows ${rowList(ones(f))}; its table is in the figure. It is to be split at the input $${x}$.`,
      `$f(c, b, a)$ ist 1 in den Zeilen ${rowList(ones(f))}; ihre Tabelle steht im Bild. Sie soll am Eingang $${x}$ aufgeteilt werden.`,
    ),
    logic: { kind: 'logic', show: 'table', function: f, caption: t('The truth table of $f$.', 'Die Wahrheitstabelle von $f$.') },
    parts: [
      {
        title: t('a) The cofactors', 'a) Die Kofaktoren'),
        stations: [cofactorStation('zero', f0, 0, undefined), cofactorStation('one', f1, 1, 'zero')],
      },
      {
        title: t('b) The expansion', 'b) Die Entwicklung'),
        stations: [
          logicStation('expression', {
            id: 'expansion',
            title: t(`$f$ split at $${x}$`, `$f$ an $${x}$ aufgeteilt`),
            question: t(
              `Write $f = \\lnot ${x} \\land f_{${x}=0} \\lor ${x} \\land f_{${x}=1}$, each cofactor as an expression of ${others}.`,
              `Schreib $f = \\lnot ${x} \\land f_{${x}=0} \\lor ${x} \\land f_{${x}=1}$, jeden Kofaktor als Ausdruck von ${others}.`,
            ),
            check: { function: f, form: 'any', example: expansion },
            after: ['one'],
            cards: ['shannon'],
            hints: [
              t('Write each cofactor from its table first.', 'Schreib zuerst jeden Kofaktor aus seiner Tabelle.'),
              { text: t('Put each in brackets behind its $x$ or $\\lnot x$.', 'Setz jeden in Klammern hinter sein $x$ oder $\\lnot x$.'), card: 'shannon' },
              t(`$f_{${x}=0} = ${tex(e0)}$, $f_{${x}=1} = ${tex(e1)}$`, `$f_{${x}=0} = ${tex(e0)}$, $f_{${x}=1} = ${tex(e1)}$`),
            ],
            solution: t(`$f = ${expansion}$`, `$f = ${expansion}$`),
          }),
        ],
      },
    ],
    further: [],
    cards: [SHANNON, TRUTH_TABLE],
  };
}

export const SHANNON_LESSON = defineGenerator({
  id: 'shannon',
  family: 'D35',
  title: t('Shannon expansion', 'Shannon-Entwicklung'),
  summary: t('A function split at one input into its two cofactors.', 'Eine Funktion an einem Eingang in ihre zwei Kofaktoren aufgeteilt.'),
  given: GIVEN,
  make: makeShannon,
});
