import { logicStation } from '@sdk/builders';
import { functionOf, multipliedOut, parse } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { DE_MORGAN, LAWS, NORMAL_FORMS } from '../cards';
import { ANY, choiceStation, INTRO, substitute, t, tex, VARS3 } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D23 Konjunktive Normalform: which expression is a KNF, and an expression brought into a KNF by
 * multiplying out the other way round.
 */
export function makeKnf(random: Random, _given: string, scenario: Scenario): Sheet {
  const names = random.shuffle(VARS3);
  const put = (latex: string) => substitute(latex, names);
  const expression = put(scenario.expression);
  const e = parse(expression);
  const f = functionOf(e, VARS3, 'f');
  const knf = multipliedOut(e, 'knf');
  const [x, y, z] = names;
  return {
    intro: INTRO,
    scenario: t(`$f = ${expression}$ is to be written as a KNF.`, `$f = ${expression}$ soll als KNF geschrieben werden.`),
    parts: [
      {
        title: t('a) What a KNF is', 'a) Was eine KNF ist'),
        stations: [
          choiceStation(random, {
            id: 'which',
            title: t('Which is a KNF?', 'Welches ist eine KNF?'),
            question: t('Which of these expressions is a KNF?', 'Welcher dieser Ausdrücke ist eine KNF?'),
            right: t(`$(${x} \\lor \\lnot ${y}) \\land ${z}$`, `$(${x} \\lor \\lnot ${y}) \\land ${z}$`),
            wrong: [
              { text: t(`$${x} \\lor \\lnot ${y} \\land ${z}$`, `$${x} \\lor \\lnot ${y} \\land ${z}$`), why: t('An AND inside an OR: that is a DNF, no AND of ORs.', 'Ein UND in einem ODER: Das ist eine DNF, kein UND von ODERs.') },
              { text: t(`$\\overline{${x} \\lor ${y}} \\land ${z}$`, `$\\overline{${x} \\lor ${y}} \\land ${z}$`), why: t('A bar over more than one input.', 'Ein Strich über mehr als einem Eingang.') },
            ],
            cards: ['normal-forms'],
            hints: [
              t('What may stand inside the ORs of a KNF?', 'Was darf in den ODERs einer KNF stehen?'),
              { text: t('Literals only: inputs, each with or without its own bar.', 'Nur Literale: Eingänge, jeder mit oder ohne eigenen Strich.'), card: 'normal-forms' },
              t('An AND of ORs in brackets, no long bars.', 'Ein UND von ODERs in Klammern, keine langen Striche.'),
            ],
            solution: t(`$(${x} \\lor \\lnot ${y}) \\land ${z}$: an AND of ORs of literals.`, `$(${x} \\lor \\lnot ${y}) \\land ${z}$: ein UND von ODERs aus Literalen.`),
          }),
        ],
      },
      {
        title: t('b) Into a KNF', 'b) In eine KNF'),
        stations: [
          logicStation('expression', {
            id: 'knf',
            title: t('$f$ as a KNF', '$f$ als KNF'),
            question: t('Write $f$ as a KNF.', 'Schreib $f$ als KNF.'),
            check: { function: f, form: 'knf', example: tex(knf) },
            after: ['which'],
            cards: ['normal-forms', 'de-morgan', 'laws'],
            hints: [
              scenario.bars ? t('Draw the long bar in first.', 'Zieh zuerst den langen Strich hinein.') : t('Where does an AND stand inside an OR?', 'Wo steht ein UND in einem ODER?'),
              { text: t('Multiply out the other way: $x \\lor y \\land z = (x \\lor y) \\land (x \\lor z)$.', 'Multipliziere andersherum aus: $x \\lor y \\land z = (x \\lor y) \\land (x \\lor z)$.'), card: 'laws' },
              t('Drop any OR with an input and its negation: it is always 1.', 'Streich jedes ODER mit einem Eingang und seiner Negation: Es ist immer 1.'),
            ],
            solution: t(`$f = ${tex(knf)}$`, `$f = ${tex(knf)}$`),
          }),
        ],
      },
    ],
    further: [],
    cards: [NORMAL_FORMS, DE_MORGAN, LAWS],
  };
}

export const KNF = defineGenerator({
  id: 'knf',
  family: 'D23',
  title: t('Conjunctive normal form', 'Konjunktive Normalform'),
  summary: t('An AND of ORs: what a KNF is and how an expression becomes one.', 'Ein UND von ODERs: was eine KNF ist und wie ein Ausdruck zu einer wird.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeKnf,
});
