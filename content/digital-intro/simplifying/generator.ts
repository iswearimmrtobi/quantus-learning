import { logicStation } from '@sdk/builders';
import { functionOf, parse } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import type { Both } from '@sdk/text';
import { LAWS } from '../cards';
import { ANY, choiceStation, INTRO, orderStation, substitute, t, VARS3 } from '../common';
import SCENARIOS, { type Scenario, type Step } from './scenarios';

/**
 * D18 Vereinfachen mit Gesetzen: the steps of a simplification put in order, the law of one step
 * named, and the result written as a minimal DNF.
 */

const LAW: Record<Step, Both> = {
  distributive: t('distributive law', 'Distributivgesetz'),
  complement: t('complement law', 'Komplementgesetz'),
  neutral: t('neutral element', 'neutrales Element'),
  absorption: t('absorption law', 'Absorptionsgesetz'),
  deMorgan: t('De Morgan’s law', 'De-Morgan-Gesetz'),
  idempotent: t('idempotent law', 'Idempotenzgesetz'),
};

const SAYS: Record<Step, Both> = {
  distributive: t('It multiplies out or factors out: $x \\land (y \\lor z) = x \\land y \\lor x \\land z$.', 'Es multipliziert aus oder klammert aus: $x \\land (y \\lor z) = x \\land y \\lor x \\land z$.'),
  complement: t('An input with its negation: $x \\lor \\lnot x = 1$, $x \\land \\lnot x = 0$.', 'Ein Eingang mit seiner Negation: $x \\lor \\lnot x = 1$, $x \\land \\lnot x = 0$.'),
  neutral: t('$x \\land 1 = x$, $x \\lor 0 = x$.', '$x \\land 1 = x$, $x \\lor 0 = x$.'),
  absorption: t('$x \\lor x \\land y = x$.', '$x \\lor x \\land y = x$.'),
  deMorgan: t('A bar drawn in, AND and OR swapped.', 'Ein Strich hineingezogen, UND und ODER getauscht.'),
  idempotent: t('$x \\lor x = x$, $x \\land x = x$.', '$x \\lor x = x$, $x \\land x = x$.'),
};

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

export function makeSimplifying(random: Random, _given: string, scenario: Scenario): Sheet {
  const names = scenario.text ? ['x', 'y', 'z'] : random.shuffle(VARS3);
  const put = (latex: string) => substitute(latex, names);
  const out = scenario.output;
  const expression = put(scenario.expression);
  const f = functionOf(parse(expression), VARS3, out);
  const steps = scenario.steps.map((s) => ({ ...s, latex: put(s.latex) }));
  const minimal = put(scenario.minimal);
  const k = random.int(0, steps.length - 1);
  const before = k === 0 ? expression : steps[k - 1].latex;
  const asked = steps[k];
  const others = random.shuffle((Object.keys(LAW) as Step[]).filter((l) => l !== asked.law)).slice(0, 2);
  const chain = [expression, ...steps.map((s) => s.latex)].join(' = ');
  return {
    intro: INTRO,
    scenario: scenario.text
      ? t(`${scenario.text.en} $${out} = ${expression}$`, `${scenario.text.de} $${out} = ${expression}$`)
      : t(`$${out} = ${expression}$ is to be simplified with the laws of Boolean algebra.`, `$${out} = ${expression}$ soll mit den Gesetzen der Schaltalgebra vereinfacht werden.`),
    parts: [
      {
        title: t('a) The steps', 'a) Die Schritte'),
        stations: [
          orderStation(random, {
            id: 'order',
            title: t('Step by step', 'Schritt für Schritt'),
            question: t(`Put the steps of the simplification of $${out}$ in order.`, `Bring die Schritte der Vereinfachung von $${out}$ in die richtige Reihenfolge.`),
            steps: steps.map((s, j) => ({ id: `s${j + 1}`, text: t(`$= ${s.latex}$ (${LAW[s.law].en})`, `$= ${s.latex}$ (${LAW[s.law].de})`) })),
            cards: ['laws'],
            hints: [
              t(`What can be done first with $${expression}$?`, `Was lässt sich mit $${expression}$ zuerst machen?`),
              { text: t('Each step changes one part of the line before it.', 'Jeder Schritt ändert einen Teil der Zeile davor.'), card: 'laws' },
              t(`It begins with $${steps[0].latex}$.`, `Es beginnt mit $${steps[0].latex}$.`),
            ],
            solution: t(`$${chain}$`, `$${chain}$`),
          }),
          choiceStation(random, {
            id: 'law',
            title: t('Which law?', 'Welches Gesetz?'),
            question: t(`Which law turns $${before}$ into $${asked.latex}$?`, `Welches Gesetz macht aus $${before}$ den Ausdruck $${asked.latex}$?`),
            right: t(capital(LAW[asked.law].en), capital(LAW[asked.law].de)),
            wrong: others.map((l) => ({ text: t(capital(LAW[l].en), capital(LAW[l].de)), why: SAYS[l] })),
            after: ['order'],
            cards: ['laws'],
            hints: [
              t('What part of the expression changed?', 'Welcher Teil des Ausdrucks hat sich geändert?'),
              { text: t('Find the law on the card whose two sides look like before and after.', 'Such auf der Karte das Gesetz, dessen beide Seiten wie vorher und nachher aussehen.'), card: 'laws' },
              SAYS[asked.law],
            ],
            solution: t(`${capital(LAW[asked.law].en)}: ${SAYS[asked.law].en}`, `${capital(LAW[asked.law].de)}: ${SAYS[asked.law].de}`),
          }),
        ],
      },
      {
        title: t('b) The result', 'b) Das Ergebnis'),
        stations: [
          logicStation('expression', {
            id: 'result',
            title: t('As short as it goes', 'So kurz wie möglich'),
            question: t(`Write $${out}$ as short as it goes: a minimal DNF.`, `Schreib $${out}$ so kurz wie möglich: eine minimale DNF.`),
            check: { function: f, form: 'minimalDnf', example: minimal },
            after: ['law'],
            cards: ['laws'],
            hints: [
              t('Where do the steps end?', 'Wo enden die Schritte?'),
              { text: t('A minimal DNF has as few and as short ANDs as possible.', 'Eine minimale DNF hat so wenige und so kurze UNDs wie möglich.'), card: 'laws' },
              t(`$${out} = ${minimal}$`, `$${out} = ${minimal}$`),
            ],
            solution: t(`$${out} = ${minimal}$`, `$${out} = ${minimal}$`),
          }),
        ],
      },
    ],
    further: [],
    cards: [LAWS],
  };
}

export const SIMPLIFYING = defineGenerator({
  id: 'simplifying',
  family: 'D18',
  title: t('Simplifying with the laws', 'Vereinfachen mit Gesetzen'),
  summary: t('An expression shortened law by law, down to its minimal DNF.', 'Ein Ausdruck Gesetz für Gesetz gekürzt, bis zu seiner minimalen DNF.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeSimplifying,
});
