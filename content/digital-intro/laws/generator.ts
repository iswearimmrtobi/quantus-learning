import { logicStation } from '@sdk/builders';
import { functionOf, parse } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import type { Both } from '@sdk/text';
import { LAWS, TRUTH_TABLE } from '../cards';
import { ANY, choiceStation, INTRO, substitute, t, VARS3 } from '../common';
import SCENARIOS, { type Law, type Scenario } from './scenarios';

/**
 * D17 Gesetze der Schaltalgebra: which law a step is, the law shown true by a truth table (its
 * left side with the columns in between, next to its right side), and the law applied.
 */

const NAMES: Record<Law, Both> = {
  commutative: t('Commutative law', 'Kommutativgesetz'),
  associative: t('Associative law', 'Assoziativgesetz'),
  distributive: t('Distributive law', 'Distributivgesetz'),
  absorption: t('Absorption law', 'Absorptionsgesetz'),
  deMorgan: t('De Morgan’s law', 'De-Morgan-Gesetz'),
  complement: t('Complement law', 'Komplementgesetz'),
};

const SAYS: Record<Law, Both> = {
  commutative: t('It swaps the two sides of one operator: $x \\land y = y \\land x$.', 'Es vertauscht die beiden Seiten einer Verknüpfung: $x \\land y = y \\land x$.'),
  associative: t('It moves brackets within one operator: $(x \\land y) \\land z = x \\land (y \\land z)$.', 'Es verschiebt Klammern innerhalb einer Verknüpfung: $(x \\land y) \\land z = x \\land (y \\land z)$.'),
  distributive: t('It multiplies out across the other operator: $x \\land (y \\lor z) = (x \\land y) \\lor (x \\land z)$.', 'Es multipliziert über die andere Verknüpfung aus: $x \\land (y \\lor z) = (x \\land y) \\lor (x \\land z)$.'),
  absorption: t('A term swallows a longer one that contains it: $x \\lor (x \\land y) = x$.', 'Ein Term schluckt einen längeren, der ihn enthält: $x \\lor (x \\land y) = x$.'),
  deMorgan: t('It draws a bar in and swaps AND and OR: $\\overline{x \\land y} = \\lnot x \\lor \\lnot y$.', 'Es zieht einen Strich hinein und tauscht UND und ODER: $\\overline{x \\land y} = \\lnot x \\lor \\lnot y$.'),
  complement: t('An input with its negation: $x \\land \\lnot x = 0$, $x \\lor \\lnot x = 1$.', 'Ein Eingang mit seiner Negation: $x \\land \\lnot x = 0$, $x \\lor \\lnot x = 1$.'),
};

export function makeLaws(random: Random, _given: string, scenario: Scenario): Sheet {
  const names = random.shuffle(VARS3);
  const put = (latex: string) => substitute(latex, names);
  const statement = put(scenario.statement);
  const left = put(scenario.left);
  const right = statement.split(' = ')[1];
  const f = functionOf(parse(left), VARS3, 'f');
  const applied = put(scenario.apply.latex);
  const g = functionOf(parse(applied), VARS3, 'g');
  const example = put(scenario.apply.example);
  const wrong = random.shuffle((Object.keys(NAMES) as Law[]).filter((l) => l !== scenario.law)).slice(0, 3);
  return {
    intro: INTRO,
    scenario: t(`A law of Boolean algebra: $${statement}$. It holds for every value of its inputs.`, `Ein Gesetz der Schaltalgebra: $${statement}$. Es gilt für alle Werte seiner Eingänge.`),
    parts: [
      {
        title: t('a) Which law?', 'a) Welches Gesetz?'),
        stations: [
          choiceStation(random, {
            id: 'name',
            title: t('Name it', 'Benenne es'),
            question: t(`Which law is $${statement}$?`, `Welches Gesetz ist $${statement}$?`),
            right: NAMES[scenario.law],
            wrong: wrong.map((l) => ({ text: NAMES[l], why: SAYS[l] })),
            cards: ['laws'],
            hints: [
              t('What changes from the left side to the right?', 'Was ändert sich von der linken Seite zur rechten?'),
              { text: t('Compare it with the laws on the card.', 'Vergleiche es mit den Gesetzen auf der Karte.'), card: 'laws' },
              SAYS[scenario.law],
            ],
            solution: t(`${NAMES[scenario.law].en}.`, `${NAMES[scenario.law].de}.`),
          }),
        ],
      },
      {
        title: t('b) Shown by a table', 'b) Mit einer Tabelle gezeigt'),
        stations: [
          logicStation('truthTable', {
            id: 'table',
            title: t('The left side', 'Die linke Seite'),
            question: t(
              `Fill in $f = ${left}$, the column in between first. Then compare $f$ with $${right}$ row by row.`,
              `Füll $f = ${left}$ aus, zuerst die Spalte dazwischen. Dann vergleiche $f$ Zeile für Zeile mit $${right}$.`,
            ),
            check: { function: f, columns: scenario.columns.map((c) => ({ latex: put(c) })) },
            after: ['name'],
            cards: ['truth-table', 'laws'],
            hints: [
              t('The column in between first, then $f$ from it.', 'Zuerst die Spalte dazwischen, dann $f$ daraus.'),
              { text: t('A law holds in every row: $f$ is the right side everywhere.', 'Ein Gesetz gilt in jeder Zeile: $f$ ist überall die rechte Seite.'), card: 'laws' },
              t(`$f$ is $${right}$ in each row.`, `$f$ ist in jeder Zeile $${right}$.`),
            ],
            solution: t(`$f$ is $${right}$ in every row: the law holds.`, `$f$ ist in jeder Zeile $${right}$: Das Gesetz gilt.`),
          }),
        ],
      },
      {
        title: t('c) Applied', 'c) Angewandt'),
        stations: [
          logicStation('expression', {
            id: 'apply',
            title: t('Use the law', 'Das Gesetz anwenden'),
            question: t(`Apply the law to $g = ${applied}$. ${scenario.apply.task.en}`, `Wende das Gesetz auf $g = ${applied}$ an. ${scenario.apply.task.de}`),
            check: { function: g, form: scenario.apply.form, example },
            after: ['table'],
            cards: ['laws'],
            hints: [
              t('Which part of $g$ stands where $x$, $y$, $z$ stand in the law?', 'Welcher Teil von $g$ steht dort, wo im Gesetz $x$, $y$, $z$ stehen?'),
              { text: t('Put those parts into the right side of the law.', 'Setz diese Teile in die rechte Seite des Gesetzes ein.'), card: 'laws' },
              t(`$g = ${example}$`, `$g = ${example}$`),
            ],
            solution: t(`$g = ${example}$`, `$g = ${example}$`),
          }),
        ],
      },
    ],
    further: [],
    cards: [LAWS, TRUTH_TABLE],
  };
}

export const LAWS_LESSON = defineGenerator({
  id: 'laws',
  family: 'D17',
  title: t('Laws of Boolean algebra', 'Gesetze der Schaltalgebra'),
  summary: t('A law named, shown true by its table, and applied to an expression.', 'Ein Gesetz benannt, mit seiner Tabelle gezeigt und auf einen Ausdruck angewandt.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeLaws,
});
