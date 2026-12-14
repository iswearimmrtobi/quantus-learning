import { logicStation } from '@sdk/builders';
import { formOf, minimalCover, primes, randomFunction, termOf, type Pattern } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { IMPLICANTS, TISON } from '../cards';
import { choiceStation, INTRO, math, orderStation, t, tex, VARS3, VARS4 } from '../common';

/**
 * D33 Das Verfahren nach Tison: the consensus of two products, the steps of the method in order,
 * and all prime implicants found from a DNF that has fewer.
 */

export const GIVEN = [
  { id: 'three', label: t('Three inputs', 'Drei Eingänge') },
  { id: 'four', label: t('Four inputs', 'Vier Eingänge') },
];

/** The consensus of two patterns, or null unless they clash in exactly one input. */
function consensus(p: Pattern, q: Pattern): Pattern | null {
  const clash = [...p].map((c, k) => c !== '-' && q[k] !== '-' && c !== q[k]);
  if (clash.filter(Boolean).length !== 1) return null;
  return [...p].map((c, k) => (clash[k] ? '-' : c === '-' ? q[k] : c)).join('');
}

export function makeTison(random: Random, given: string): Sheet {
  const inputs = given === 'four' ? VARS4 : VARS3;
  const options = { inputs, ones: (inputs.length === 4 ? [6, 9] : [3, 5]) as [number, number], name: 'f' };
  // A function whose minimal DNF leaves out some prime, and has a pair with a consensus.
  for (let attempt = 0; ; attempt++) {
    const f = randomFunction(random, options);
    const cover = minimalCover(f);
    const all = primes(f);
    const pairs = cover.flatMap((p, i) => cover.slice(i + 1).flatMap((q) => (consensus(p, q) ? [[p, q, consensus(p, q)!] as const] : [])));
    if ((all.length <= cover.length || !pairs.length) && attempt < 500) continue;
    const [p, q, c] = random.pick(pairs);
    const term = (x: Pattern) => math(termOf(x, inputs));
    const dnf = formOf(cover, inputs);
    // Wrong consensus terms: the AND of both whole, and the OR of the rests.
    const both = `$${tex(termOf(p, inputs))} \\land ${tex(termOf(q, inputs))}$`;
    return {
      intro: INTRO,
      scenario: t(`A DNF of $f(${inputs.join(', ')})$: $f = ${tex(dnf)}$.`, `Eine DNF von $f(${inputs.join(', ')})$: $f = ${tex(dnf)}$.`),
      parts: [
        {
          title: t('a) The method', 'a) Das Verfahren'),
          stations: [
            choiceStation(random, {
              id: 'consensus',
              title: t('A consensus', 'Ein Konsens'),
              question: t(`What is the consensus of ${term(p)} and ${term(q)}?`, `Was ist der Konsens von ${term(p)} und ${term(q)}?`),
              right: t(term(c), term(c)),
              wrong: [
                { text: t(both, both), why: t('That is 0: an input and its negation together. The clashing input drops out.', 'Das ist 0: ein Eingang mit seiner Negation zusammen. Der widersprüchliche Eingang fällt weg.') },
                ...(c.replace(/-/g, '').length > 1 ? [{ text: t(`$${tex(formOf([c.replace(/[01]/, '-')], inputs))}$`, `$${tex(formOf([c.replace(/[01]/, '-')], inputs))}$`), why: t('The consensus keeps the rest of both products.', 'Der Konsens behält den Rest beider Produkte.') }] : []),
              ],
              cards: ['tison'],
              hints: [
                t('Which input stands plain in one and negated in the other?', 'Welcher Eingang steht im einen normal und im anderen negiert?'),
                { text: t('Drop it, and AND what is left of both.', 'Lass ihn weg und verknüpf mit UND, was von beiden übrig bleibt.'), card: 'tison' },
                t(`It is ${term(c)}.`, `Es ist ${term(c)}.`),
              ],
              solution: t(`${term(c)}`, `${term(c)}`),
            }),
            orderStation(random, {
              id: 'order',
              title: t('The steps', 'Die Schritte'),
              question: t('Put the steps of Tison’s method in order.', 'Bring die Schritte des Verfahrens nach Tison in die richtige Reihenfolge.'),
              steps: [
                { id: 'start', text: t('Start from any DNF of the function.', 'Geh von einer beliebigen DNF der Funktion aus.') },
                { id: 'input', text: t('Take an input that stands plain in one product and negated in another.', 'Nimm einen Eingang, der in einem Produkt normal und in einem anderen negiert steht.') },
                { id: 'add', text: t('Add the consensus of every such pair.', 'Füg den Konsens jedes solchen Paars hinzu.') },
                { id: 'strike', text: t('Strike the products absorbed by others.', 'Streich die Produkte, die andere absorbieren.') },
                { id: 'repeat', text: t('Go on with the next input until nothing changes: what is left are the prime implicants.', 'Mach mit dem nächsten Eingang weiter, bis sich nichts mehr ändert: Was übrig ist, sind die Primimplikanten.') },
              ],
              after: ['consensus'],
              cards: ['tison'],
              hints: [
                t('What does the method start from?', 'Wovon geht das Verfahren aus?'),
                { text: t('The consensus terms come before striking.', 'Die Konsensterme kommen vor dem Streichen.'), card: 'tison' },
                t('Start, input, consensus, strike, repeat.', 'Anfang, Eingang, Konsens, streichen, wiederholen.'),
              ],
              solution: t('From a DNF, input by input: add the consensus terms, strike what is absorbed, until nothing changes.', 'Von einer DNF aus, Eingang für Eingang: Konsensterme hinzufügen, Absorbiertes streichen, bis sich nichts mehr ändert.'),
            }),
          ],
        },
        {
          title: t('b) All prime implicants', 'b) Alle Primimplikanten'),
          stations: [
            logicStation('terms', {
              id: 'primes',
              title: t('The primes by Tison', 'Die Primimplikanten nach Tison'),
              question: t('List all prime implicants of $f$.', 'Gib alle Primimplikanten von $f$ an.'),
              check: { function: f, form: 'dnf', asked: 'primes' },
              after: ['order'],
              cards: ['tison', 'implicants'],
              hints: [
                t('The products of the DNF are implicants; are they all?', 'Die Produkte der DNF sind Implikanten; sind das alle?'),
                { text: t(`Add the consensus terms, such as ${term(c)}.`, `Füg die Konsensterme hinzu, wie ${term(c)}.`), card: 'tison' },
                t(`There are ${all.length}.`, `Es sind ${all.length}.`),
              ],
              solution: t(`The prime implicants: ${all.map(term).join(', ')}.`, `Die Primimplikanten: ${all.map(term).join(', ')}.`),
            }),
          ],
        },
      ],
      further: [],
      cards: [TISON, IMPLICANTS],
    };
  }
}

export const TISON_LESSON = defineGenerator({
  id: 'tison',
  family: 'D33',
  title: t('Tison’s method', 'Das Verfahren nach Tison'),
  summary: t('Consensus terms added and absorbed ones struck: all primes from a DNF.', 'Konsensterme hinzugefügt, absorbierte gestrichen: alle Primimplikanten aus einer DNF.'),
  given: GIVEN,
  make: makeTison,
});
