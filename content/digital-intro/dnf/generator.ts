import { logicStation } from '@sdk/builders';
import { functionOf, multipliedOut, parse } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { DE_MORGAN, LAWS, NORMAL_FORMS } from '../cards';
import { ANY, choiceStation, INTRO, orderStation, substitute, t, tex, VARS3 } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D21 Disjunktive Normalform: which expression is a DNF, the steps that make one in order, and an
 * expression brought into a DNF.
 */
export function makeDnf(random: Random, _given: string, scenario: Scenario): Sheet {
  const names = random.shuffle(VARS3);
  const put = (latex: string) => substitute(latex, names);
  const expression = put(scenario.expression);
  const e = parse(expression);
  const f = functionOf(e, VARS3, 'f');
  const dnf = multipliedOut(e);
  const [x, y, z] = names;
  return {
    intro: INTRO,
    scenario: t(`$f = ${expression}$ is to be written as a DNF.`, `$f = ${expression}$ soll als DNF geschrieben werden.`),
    parts: [
      {
        title: t('a) What a DNF is', 'a) Was eine DNF ist'),
        stations: [
          choiceStation(random, {
            id: 'which',
            title: t('Which is a DNF?', 'Welches ist eine DNF?'),
            question: t('Which of these expressions is a DNF?', 'Welcher dieser Ausdrücke ist eine DNF?'),
            right: t(`$${x} \\land \\lnot ${y} \\lor ${z}$`, `$${x} \\land \\lnot ${y} \\lor ${z}$`),
            wrong: [
              { text: t(`$${x} \\land (\\lnot ${y} \\lor ${z})$`, `$${x} \\land (\\lnot ${y} \\lor ${z})$`), why: t('An OR inside an AND: that is no OR of ANDs.', 'Ein ODER in einem UND: Das ist kein ODER von UNDs.') },
              { text: t(`$\\overline{${x} \\land ${y}} \\lor ${z}$`, `$\\overline{${x} \\land ${y}} \\lor ${z}$`), why: t('A bar over more than one input.', 'Ein Strich über mehr als einem Eingang.') },
            ],
            cards: ['normal-forms'],
            hints: [
              t('What may stand inside the ANDs of a DNF?', 'Was darf in den UNDs einer DNF stehen?'),
              { text: t('Literals only: inputs, each with or without its own bar.', 'Nur Literale: Eingänge, jeder mit oder ohne eigenen Strich.'), card: 'normal-forms' },
              t('An OR of ANDs, no brackets, no long bars.', 'Ein ODER von UNDs, keine Klammern, keine langen Striche.'),
            ],
            solution: t(`$${x} \\land \\lnot ${y} \\lor ${z}$: an OR of ANDs of literals.`, `$${x} \\land \\lnot ${y} \\lor ${z}$: ein ODER von UNDs aus Literalen.`),
          }),
          orderStation(random, {
            id: 'order',
            title: t('The way to a DNF', 'Der Weg zur DNF'),
            question: t('Put the steps that bring an expression into a DNF in order.', 'Bring die Schritte, die einen Ausdruck in eine DNF bringen, in die richtige Reihenfolge.'),
            steps: [
              { id: 'bars', text: t('Draw the long bars in with De Morgan.', 'Die langen Striche mit De Morgan hineinziehen.') },
              { id: 'multiply', text: t('Multiply out with the distributive law.', 'Mit dem Distributivgesetz ausmultiplizieren.') },
              { id: 'drop', text: t('Drop the ANDs that hold an input and its negation.', 'Die UNDs streichen, die einen Eingang und seine Negation enthalten.') },
              { id: 'once', text: t('Write a literal or an AND that occurs twice once only.', 'Ein Literal oder ein UND, das doppelt vorkommt, nur einmal schreiben.') },
            ],
            free: [['drop', 'once']],
            after: ['which'],
            cards: ['normal-forms'],
            hints: [
              t('What stops you from multiplying out?', 'Was hindert dich am Ausmultiplizieren?'),
              { text: t('A long bar must go before you can multiply out.', 'Ein langer Strich muss weg, bevor du ausmultiplizieren kannst.'), card: 'normal-forms' },
              t('Bars, multiply, then tidy up.', 'Striche, ausmultiplizieren, dann aufräumen.'),
            ],
            solution: t('De Morgan, multiply out, drop contradictions, take repeats once.', 'De Morgan, ausmultiplizieren, Widersprüche streichen, Doppeltes einmal nehmen.'),
          }),
        ],
      },
      {
        title: t('b) Into a DNF', 'b) In eine DNF'),
        stations: [
          logicStation('expression', {
            id: 'dnf',
            title: t('$f$ as a DNF', '$f$ als DNF'),
            question: t('Write $f$ as a DNF.', 'Schreib $f$ als DNF.'),
            check: { function: f, form: 'dnf', example: tex(dnf) },
            after: ['order'],
            cards: ['normal-forms', 'de-morgan', 'laws'],
            hints: [
              scenario.bars ? t('Draw the long bar in first.', 'Zieh zuerst den langen Strich hinein.') : t('Which brackets hold an OR inside an AND?', 'Welche Klammern enthalten ein ODER in einem UND?'),
              { text: t('Multiply each literal of one bracket with each of the other.', 'Multipliziere jedes Literal der einen Klammer mit jedem der anderen.'), card: 'laws' },
              t('Drop any AND with an input and its negation.', 'Streich jedes UND mit einem Eingang und seiner Negation.'),
            ],
            solution: t(`$f = ${tex(dnf)}$`, `$f = ${tex(dnf)}$`),
          }),
        ],
      },
    ],
    further: [],
    cards: [NORMAL_FORMS, DE_MORGAN, LAWS],
  };
}

export const DNF = defineGenerator({
  id: 'dnf',
  family: 'D21',
  title: t('Disjunctive normal form', 'Disjunktive Normalform'),
  summary: t('An OR of ANDs: what a DNF is and how an expression becomes one.', 'Ein ODER von UNDs: was eine DNF ist und wie ein Ausdruck zu einer wird.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeDnf,
});
