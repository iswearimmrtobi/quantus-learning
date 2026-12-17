import { logicStation } from '@sdk/builders';
import { canonicalDnf, minimalCover, minimalForm, ones, randomFunction, type Pattern } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { COST } from '../cards';
import { ANY, choiceStation, INTRO, t, tex, VARS3 } from '../common';

/**
 * D34 Kosten und Laufzeit: the gate inputs of the canonical and the minimal DNF of a function
 * (NOTs free, the inputs come negated too), and the gate levels a DNF needs.
 */

/** The gate inputs of the DNF of `terms`, each with `literals` literals: ANDs of two or more, and the OR. */
const gateInputs = (literals: number[]) => literals.filter((n) => n > 1).reduce((sum, n) => sum + n, 0) + (literals.length > 1 ? literals.length : 0);

const literalsOf = (p: Pattern) => p.replace(/-/g, '').length;

export function makeCost(random: Random): Sheet {
  let f = randomFunction(random, { inputs: VARS3, ones: [3, 5], name: 'f' });
  // Two products or more, one of them an AND, and cheaper than the canonical DNF.
  const fits = (g: typeof f) => {
    const cover = minimalCover(g);
    return cover.length > 1 && cover.some((p) => literalsOf(p) > 1) && gateInputs(cover.map(literalsOf)) < gateInputs(ones(g).map(() => 3));
  };
  for (let attempt = 0; attempt < 200 && !fits(f); attempt++) f = randomFunction(random, { inputs: VARS3, ones: [3, 5], name: 'f' });
  const rows = ones(f);
  const canonical = gateInputs(rows.map(() => 3));
  const cover = minimalCover(f);
  const minimal = gateInputs(cover.map(literalsOf));
  const ands = cover.filter((p) => literalsOf(p) > 1).map(literalsOf);
  const sum = [...ands, cover.length].join(' + ');
  return {
    intro: INTRO,
    scenario: t(
      `$f(c, b, a)$ as its canonical DNF: $f = ${tex(canonicalDnf(f))}$, and as its minimal DNF: $f = ${tex(minimalForm(f))}$. The inputs come plain and negated: NOT gates cost nothing.`,
      `$f(c, b, a)$ als kanonische DNF: $f = ${tex(canonicalDnf(f))}$, und als minimale DNF: $f = ${tex(minimalForm(f))}$. Die Eingänge gibt es normal und negiert: NICHT-Gatter kosten nichts.`,
    ),
    parts: [
      {
        title: t('a) The cost', 'a) Die Kosten'),
        stations: [
          logicStation('number', {
            id: 'canonical',
            title: t('The canonical DNF', 'Die kanonische DNF'),
            question: t('How many gate inputs has the circuit of the canonical DNF?', 'Wie viele Gattereingänge hat die Schaltung der kanonischen DNF?'),
            check: { value: String(canonical), format: { base: 10, representation: 'unsigned' } },
            placeholder: '0',
            cards: ['cost'],
            hints: [
              t('How many ANDs, with how many inputs each?', 'Wie viele UNDs, mit je wie vielen Eingängen?'),
              { text: t('Each minterm is an AND of 3 inputs; the OR has one input per minterm.', 'Jeder Minterm ist ein UND mit 3 Eingängen; das ODER hat einen Eingang je Minterm.'), card: 'cost' },
              t(`$${rows.length} \\cdot 3 + ${rows.length}$`, `$${rows.length} \\cdot 3 + ${rows.length}$`),
            ],
            solution: t(`$${rows.length} \\cdot 3 + ${rows.length} = ${canonical}$`, `$${rows.length} \\cdot 3 + ${rows.length} = ${canonical}$`),
          }),
          logicStation('number', {
            id: 'minimal',
            title: t('The minimal DNF', 'Die minimale DNF'),
            question: t('And the circuit of the minimal DNF?', 'Und die Schaltung der minimalen DNF?'),
            check: { value: String(minimal), format: { base: 10, representation: 'unsigned' } },
            placeholder: '0',
            after: ['canonical'],
            cards: ['cost'],
            hints: [
              t('A product of one literal needs no AND: it goes straight into the OR.', 'Ein Produkt aus einem Literal braucht kein UND: Es geht direkt ins ODER.'),
              { text: t('Count the literals of each longer product, then the inputs of the OR.', 'Zähl die Literale jedes längeren Produkts, dann die Eingänge des ODER.'), card: 'cost' },
              t(`$${sum}$`, `$${sum}$`),
            ],
            solution: t(`$${sum} = ${minimal}$`, `$${sum} = ${minimal}$`),
          }),
        ],
      },
      {
        title: t('b) The delay', 'b) Die Laufzeit'),
        stations: [
          choiceStation(random, {
            id: 'levels',
            title: t('Gate levels', 'Gatterstufen'),
            question: t('How many gate levels does a signal pass in the circuit of the minimal DNF?', 'Wie viele Gatterstufen durchläuft ein Signal in der Schaltung der minimalen DNF?'),
            right: t('Two: an AND, then the OR.', 'Zwei: ein UND, dann das ODER.'),
            wrong: [
              { text: t('One per product.', 'Eine je Produkt.'), why: t('The products work side by side, not one after another.', 'Die Produkte arbeiten nebeneinander, nicht nacheinander.') },
              { text: t('Three: NOT, AND, OR.', 'Drei: NICHT, UND, ODER.'), why: t('The inputs come negated already: no NOT level here.', 'Die Eingänge gibt es schon negiert: hier keine NICHT-Stufe.') },
            ],
            after: ['minimal'],
            cards: ['cost'],
            hints: [
              t('Follow one signal from a switch to the lamp.', 'Folg einem Signal vom Schalter bis zur Lampe.'),
              { text: t('Gates side by side count as one level.', 'Gatter nebeneinander zählen als eine Stufe.'), card: 'cost' },
              t('AND, then OR.', 'UND, dann ODER.'),
            ],
            solution: t('Two levels, for both DNFs: the minimal one is cheaper, not faster.', 'Zwei Stufen, bei beiden DNFs: Die minimale ist billiger, nicht schneller.'),
          }),
        ],
      },
    ],
    further: [],
    cards: [COST],
  };
}

export const COST_LESSON = defineGenerator({
  id: 'cost',
  family: 'D34',
  title: t('Cost and delay', 'Kosten und Laufzeit'),
  summary: t('Gate inputs counted for the canonical and the minimal DNF, and their levels.', 'Gattereingänge der kanonischen und der minimalen DNF gezählt, und ihre Stufen.'),
  given: ANY,
  make: makeCost,
});
