import { gatesStation, logicStation } from '@sdk/builders';
import { and, functionOf, minimalForm, nandForm, norForm, not, or, parse, type Expr } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { DE_MORGAN, GATES, NAND_NOR } from '../cards';
import { INTRO, otherCircuits, t, tex, VARS3 } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D20 Nur NAND, nur NOR: a rule written with NANDs only (from its minimal DNF) or NORs only (from
 * its minimal KNF), then built on a board with only that chip type.
 */

export const GIVEN = [
  { id: 'nand', label: t('Only NAND chips', 'Nur NAND-Bausteine') },
  { id: 'nor', label: t('Only NOR chips', 'Nur NOR-Bausteine') },
];

/** `e` with each negated input written as a gate of the kind: $\overline{a \land a}$ or $\overline{a \lor a}$. */
function gatesOnly(e: Expr, kind: 'nand' | 'nor'): Expr {
  if (e.op === 'not') {
    if (e.of.op === 'var') return not({ op: kind === 'nand' ? 'and' : 'or', of: [e.of, e.of] });
    return not(gatesOnly(e.of, kind));
  }
  if (e.op === 'var' || e.op === 'const') return e;
  const of = e.of.map((x) => gatesOnly(x, kind));
  return e.op === 'and' ? and(...of) : e.op === 'or' ? or(...of) : { op: e.op, of };
}

export function makeNandNor(random: Random, given: string, scenario: Scenario): Sheet {
  const kind = given === 'nor' ? 'nor' : 'nand';
  const nand = kind === 'nand';
  const out = scenario.output;
  const f = functionOf(parse(scenario.expression), VARS3, out);
  const minimal = minimalForm(f, nand ? 'dnf' : 'knf');
  const only = gatesOnly(nand ? nandForm(minimal) : norForm(minimal), kind);
  const name = nand ? 'NAND' : 'NOR';
  return {
    intro: INTRO,
    scenario: t(
      `${scenario.text.en} On the board only ${name} chips are left.`,
      `${scenario.text.de} Auf der Platine sind nur noch ${name}-Bausteine übrig.`,
    ),
    parts: [
      {
        title: t(`a) With ${name}s only`, `a) Nur mit ${name}`),
        stations: [
          logicStation('expression', {
            id: 'written',
            title: t(`$${out}$ in ${name}s`, `$${out}$ in ${name}`),
            question: t(
              `Write $${out}$ with ${name}s only: ${nand ? 'bars over ANDs' : 'bars over ORs'}, nothing else.`,
              `Schreib $${out}$ nur mit ${name}: ${nand ? 'Striche über UNDs' : 'Striche über ODERs'}, sonst nichts.`,
            ),
            check: { function: f, form: nand ? 'nandOnly' : 'norOnly', example: tex(only) },
            cards: ['nand-nor', 'de-morgan'],
            hints: [
              t(`Start from the minimal ${nand ? 'DNF' : 'KNF'} of $${out}$.`, `Fang bei der minimalen ${nand ? 'DNF' : 'KNF'} von $${out}$ an.`),
              { text: t('Put a double bar over it and draw the lower bar in with De Morgan.', 'Setz einen Doppelstrich darüber und zieh den unteren Strich mit De Morgan hinein.'), card: 'nand-nor' },
              t(`$${out} = ${tex(minimal)}$`, `$${out} = ${tex(minimal)}$`),
            ],
            solution: t(`$${out} = ${tex(only)}$`, `$${out} = ${tex(only)}$`),
          }),
        ],
      },
      {
        title: t('b) On the board', 'b) Auf der Platine'),
        stations: [
          gatesStation(random, {
            id: 'board',
            title: t(`Built from ${name}s`, `Aus ${name} gebaut`),
            question: t(`Build $${out}$ from ${name} gates only.`, `Baue $${out}$ nur aus ${name}-Gattern.`),
            check: { function: f, palette: [kind], example: tex(only) },
            others: otherCircuits(random, only, VARS3),
            after: ['written'],
            cards: ['nand-nor', 'gates'],
            hints: [
              t('One gate for each bar of your expression.', 'Ein Gatter für jeden Strich deines Ausdrucks.'),
              { text: t(`An input negated alone is a ${name} with both inputs on it.`, `Ein allein negierter Eingang ist ein ${name} mit beiden Eingängen daran.`), card: 'nand-nor' },
              t('Two levels: the inner gates first, then one gate to the lamp.', 'Zwei Stufen: zuerst die inneren Gatter, dann ein Gatter zur Lampe.'),
            ],
            solution: t(`The circuit of $${tex(only)}$.`, `Die Schaltung von $${tex(only)}$.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [NAND_NOR, DE_MORGAN, GATES],
  };
}

export const NAND_NOR_LESSON = defineGenerator({
  id: 'nand-nor',
  family: 'D20',
  title: t('NAND only, NOR only', 'Nur NAND, nur NOR'),
  summary: t('A rule written and built from one gate type only, by De Morgan.', 'Eine Regel nur aus einem Gattertyp geschrieben und gebaut, mit De Morgan.'),
  given: GIVEN,
  scenarios: SCENARIOS,
  make: makeNandNor,
});
