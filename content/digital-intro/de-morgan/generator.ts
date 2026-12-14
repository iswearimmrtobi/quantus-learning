import { logicStation } from '@sdk/builders';
import { and, functionOf, negationsIn, not, or, tableOf, v, type Expr } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { DE_MORGAN, LAWS } from '../cards';
import { ANY, choiceStation, INTRO, t, tex, VARS3 } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D19 De Morgan und Negation: a bar over two inputs drawn in, and a whole expression (an OR of
 * ANDs) negated so that no bar stands over more than one input: an AND of ORs.
 */

/** A product of `n` different inputs, each negated or not. */
const product = (random: Random, n: number): Expr => and(...random.shuffle(VARS3).slice(0, n).map((x) => (random.chance(0.4) ? not(v(x)) : v(x))));

/** An OR of products of the sizes given, not constant and not with one product inside another. */
function drawExpression(random: Random, sizes: number[]): Expr {
  for (let attempt = 0; attempt < 200; attempt++) {
    const e = or(...sizes.map((n) => product(random, n)));
    const table = tableOf(e, VARS3);
    if (!table.includes('1') || !table.includes('0') || e.op !== 'or' || e.of.length !== sizes.length) continue;
    return e;
  }
  throw new Error('No expression of this shape.');
}

export function makeDeMorgan(random: Random, _given: string, scenario: Scenario): Sheet {
  const e = drawExpression(random, scenario.products);
  const negated = negationsIn(not(e));
  const g = functionOf(not(e), VARS3, 'g');
  const [x, y] = random.shuffle(VARS3).map(v);
  const inner = random.pick(['and', 'or'] as const);
  const pair = inner === 'and' ? and(x, y) : or(x, y);
  const pairNegated = negationsIn(not(pair));
  const swapped = inner === 'and' ? and(not(x), not(y)) : or(not(x), not(y));
  return {
    intro: INTRO,
    scenario: t(`$f = ${tex(e)}$ and its negation $g = \\overline{f}$.`, `$f = ${tex(e)}$ und seine Negation $g = \\overline{f}$.`),
    parts: [
      {
        title: t('a) One bar', 'a) Ein Strich'),
        stations: [
          choiceStation(random, {
            id: 'pair',
            title: t('Drawing a bar in', 'Einen Strich hineinziehen'),
            question: t(`Which is the same as $\\overline{${tex(pair)}}$?`, `Was ist dasselbe wie $\\overline{${tex(pair)}}$?`),
            right: t(`$${tex(pairNegated)}$`, `$${tex(pairNegated)}$`),
            wrong: [
              { text: t(`$${tex(swapped)}$`, `$${tex(swapped)}$`), why: t(`The bars are right, but the ${inner === 'and' ? 'AND' : 'OR'} must turn into ${inner === 'and' ? 'OR' : 'AND'}.`, `Die Striche stimmen, aber das ${inner === 'and' ? 'UND' : 'ODER'} muss zu ${inner === 'and' ? 'ODER' : 'UND'} werden.`) },
              { text: t(`$${tex(inner === 'and' ? or(not(x), y) : and(not(x), y))}$`, `$${tex(inner === 'and' ? or(not(x), y) : and(not(x), y))}$`), why: t('Every input under the bar gets its own bar.', 'Jeder Eingang unter dem Strich bekommt seinen eigenen Strich.') },
            ],
            cards: ['de-morgan'],
            hints: [
              t('What happens to the operator under the bar?', 'Was passiert mit der Verknüpfung unter dem Strich?'),
              { text: t('AND becomes OR and OR becomes AND, and each input is negated.', 'UND wird ODER und ODER wird UND, und jeder Eingang wird negiert.'), card: 'de-morgan' },
              t('Try a row: $x = 1$, $y = 0$.', 'Probier eine Zeile: $x = 1$, $y = 0$.'),
            ],
            solution: t(`$\\overline{${tex(pair)}} = ${tex(pairNegated)}$`, `$\\overline{${tex(pair)}} = ${tex(pairNegated)}$`),
          }),
        ],
      },
      {
        title: t('b) A whole expression', 'b) Ein ganzer Ausdruck'),
        stations: [
          logicStation('expression', {
            id: 'negate',
            title: t('$g$ without long bars', '$g$ ohne lange Striche'),
            question: t(
              'Write $g = \\overline{f}$ with no bar over more than one input: an AND of ORs.',
              'Schreib $g = \\overline{f}$ ohne Strich über mehr als einem Eingang: ein UND von ODERs.',
            ),
            check: { function: g, form: 'knf', example: tex(negated) },
            after: ['pair'],
            cards: ['de-morgan', 'laws'],
            hints: [
              t('First the bar over the whole OR: it becomes an AND of barred products.', 'Zuerst der Strich über dem ganzen ODER: Er wird zu einem UND von überstrichenen Produkten.'),
              { text: t('Then each barred product becomes an OR of barred inputs; two bars cancel.', 'Dann wird jedes überstrichene Produkt zu einem ODER von überstrichenen Eingängen; zwei Striche heben sich auf.'), card: 'de-morgan' },
              t(`$g = ${e.op === 'or' ? e.of.map((p) => `\\overline{${tex(p)}}`).join(' \\land ') : `\\overline{${tex(e)}}`}$`, `$g = ${e.op === 'or' ? e.of.map((p) => `\\overline{${tex(p)}}`).join(' \\land ') : `\\overline{${tex(e)}}`}$`),
            ],
            solution: t(`$g = ${tex(negated)}$`, `$g = ${tex(negated)}$`),
          }),
        ],
      },
    ],
    further: [],
    cards: [DE_MORGAN, LAWS],
  };
}

export const DE_MORGAN_LESSON = defineGenerator({
  id: 'de-morgan',
  family: 'D19',
  title: t('De Morgan and negation', 'De Morgan und Negation'),
  summary: t('Bars drawn in: AND turns into OR, and a whole expression negated.', 'Striche hineingezogen: UND wird ODER, und ein ganzer Ausdruck negiert.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makeDeMorgan,
});
