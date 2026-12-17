import { logicStation } from '@sdk/builders';
import { and, functionOf, not, or, v } from '@sdk/logic';
import type { Worksheet, WorksheetGenerator } from '@sdk/model';
import type { Random } from '@sdk/random';
import { TRUTH_TABLE } from '../cards';
import { math, t, tex, VARS2 } from '../common';

/**
 * T3 (DT1) Wahrheitstabelle ausfüllen: how a truth table is filled in. A cell is tapped through 0 and
 * 1; a column in between is filled the same way. Two switches, a lamp that is on when both are.
 */
export function makeTable(random: Random): Worksheet {
  const [b, a] = VARS2.map(v);
  const both = random.chance(0.5);
  const lamp = both ? and(b, a) : or(b, a);
  const f = functionOf(lamp, VARS2, 'f');
  const between = not(a);
  const g = functionOf(and(b, between), VARS2, 'g');
  return {
    id: 'intro-table',
    family: 'T3',
    title: t('Filling in a truth table', 'Wahrheitstabelle ausfüllen'),
    intro: t('Here you tap the cells of a truth table.', 'Hier tippst du die Zellen einer Wahrheitstabelle an.'),
    learn: [
      t('How to fill in the output column of a truth table', 'Wie du die Ausgangsspalte einer Wahrheitstabelle ausfüllst'),
      t('How to fill in a column in between first', 'Wie du zuerst eine Spalte dazwischen ausfüllst'),
      t('How to try the circuit with its switches', 'Wie du die Schaltung mit ihren Schaltern ausprobierst'),
    ],
    scenario: both
      ? t(
          'A lamp hangs behind two switches $b$ and $a$ in a row: it is on only when both are closed. A closed switch is 1, the lamp on is 1.',
          'Eine Lampe hängt hinter zwei Schaltern $b$ und $a$ in Reihe: Sie leuchtet nur, wenn beide geschlossen sind. Ein geschlossener Schalter ist 1, die leuchtende Lampe ist 1.',
        )
      : t(
          'A lamp hangs behind two switches $b$ and $a$ side by side: it is on when at least one is closed. A closed switch is 1, the lamp on is 1.',
          'Eine Lampe hängt hinter zwei Schaltern $b$ und $a$ nebeneinander: Sie leuchtet, wenn mindestens einer geschlossen ist. Ein geschlossener Schalter ist 1, die leuchtende Lampe ist 1.',
        ),
    logic: {
      kind: 'logic',
      show: 'circuit',
      function: f,
      expression: tex(lamp),
      caption: t('Tap the switches above the circuit and watch the lamp.', 'Tippe die Schalter über der Schaltung an und beobachte die Lampe.'),
    },
    parts: [
      {
        title: t('a) The output column', 'a) Die Ausgangsspalte'),
        stations: [
          logicStation('truthTable', {
            id: 'table',
            title: t('The lamp, row by row', 'Die Lampe, Zeile für Zeile'),
            question: t(
              'Each row is one setting of the switches, its number written in front. Tap a cell of $f$ to set it: once for 0, again for 1. Try the switches above if you are not sure, then press “Check”.',
              'Jede Zeile ist eine Stellung der Schalter, ihre Nummer steht davor. Tippe eine Zelle von $f$ an: einmal für 0, nochmal für 1. Probier die Schalter oben aus, wenn du unsicher bist, dann „Prüfen“.',
            ),
            check: { function: f },
            cards: ['truth-table'],
            hints: [
              t('Set the switches as the row says and look at the lamp.', 'Stell die Schalter so wie in der Zeile und sieh auf die Lampe.'),
              { text: t('Row 3 has $b = 1$ and $a = 1$.', 'Zeile 3 hat $b = 1$ und $a = 1$.'), card: 'truth-table' },
              both ? t('The lamp is on in row 3 only.', 'Die Lampe leuchtet nur in Zeile 3.') : t('The lamp is off in row 0 only.', 'Die Lampe ist nur in Zeile 0 aus.'),
            ],
            solution: both ? t('Only row 3 is 1: both switches closed.', 'Nur Zeile 3 ist 1: beide Schalter geschlossen.') : t('Every row but row 0 is 1.', 'Jede Zeile außer Zeile 0 ist 1.'),
          }),
        ],
      },
      {
        title: t('b) A column in between', 'b) Eine Spalte dazwischen'),
        stations: [
          logicStation('truthTable', {
            id: 'between',
            title: t('First the column in between', 'Zuerst die Spalte dazwischen'),
            question: t(
              `Another lamp is $g = ${tex(and(b, between))}$. Fill in the column ${math(between)} first, then $g$ from it and $b$.`,
              `Eine andere Lampe ist $g = ${tex(and(b, between))}$. Füll zuerst die Spalte ${math(between)} aus, dann $g$ daraus und aus $b$.`,
            ),
            check: { function: g, columns: [{ latex: tex(between) }] },
            after: ['table'],
            cards: ['truth-table'],
            hints: [
              t('$\\lnot a$ is 1 where $a$ is 0.', '$\\lnot a$ ist 1, wo $a$ 0 ist.'),
              t('$g$ is 1 where $b$ and $\\lnot a$ are both 1.', '$g$ ist 1, wo $b$ und $\\lnot a$ beide 1 sind.'),
              t('That is row 2 only.', 'Das ist nur Zeile 2.'),
            ],
            solution: t('$\\lnot a$: 1, 0, 1, 0; $g$ is 1 in row 2 only.', '$\\lnot a$: 1, 0, 1, 0; $g$ ist nur in Zeile 2 gleich 1.'),
          }),
        ],
      },
    ],
    further: [],
    cards: [TRUTH_TABLE],
    spotlights: {
      table: [
        { place: 'input', text: { en: 'Tap a cell to step it through 0, 1 and –.', de: 'Tippe eine Zelle an, um sie durch 0, 1 und – zu schalten.' } },
        { place: 'check', text: { en: 'Every row filled: check it here.', de: 'Jede Zeile ausgefüllt: Prüfe sie hier.' } },
      ],
      between: [
        { place: 'input', text: { en: 'A column between the inputs and the output, filled the same way.', de: 'Eine Spalte zwischen Eingängen und Ausgang, genauso ausgefüllt.' } },
      ],
    },
  };
}

export const TABLE: WorksheetGenerator = {
  id: 'intro-table',
  family: 'T3',
  title: t('Filling in a truth table', 'Wahrheitstabelle ausfüllen'),
  summary: t('Tap the cells of a truth table, a column in between too.', 'Zellen einer Wahrheitstabelle antippen, auch eine Spalte dazwischen.'),
  given: [{ id: 'any', label: t('Two switches and a lamp', 'Zwei Schalter und eine Lampe') }],
  make: makeTable,
};
