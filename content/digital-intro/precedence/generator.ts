import { logicStation } from '@sdk/builders';
import { bits, evaluate, functionOf, parse, rowValues } from '@sdk/logic';
import { defineGenerator, type Sheet } from '@sdk/model';
import type { Random } from '@sdk/random';
import { OPERATORS, PRECEDENCE } from '../cards';
import { ANY, choiceStation, INTRO, t, VARS3 } from '../common';
import SCENARIOS, { type Scenario } from './scenarios';

/**
 * D5 Ausdrücke auswerten, Vorrangregeln: an expression written with few brackets, evaluated for
 * two settings of its inputs; where the rules put the brackets; and an expression said in words
 * written with the brackets it needs.
 */

/** `x`, `y`, `z` of a shape replaced by the inputs drawn. */
const put = (latex: string, names: string[]) => latex.replace(/(?<![\\a-zA-Z])([xyz])(?![a-zA-Z])/g, (_, x: string) => names['xyz'.indexOf(x)]);

/** One input setting, as `c = 1, b = 0, a = 1`. */
const setting = (row: number) => VARS3.map((x, k) => `${x} = ${bits(row, 3)[k]}`).join(',\\ ');

export function makePrecedence(random: Random, _given: string, scenario: Scenario): Sheet {
  const names = random.shuffle(VARS3);
  const written = put(scenario.written, names);
  const e = parse(written);
  const [r1, r2] = random.shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
  const words = { en: put(scenario.words.en, names), de: put(scenario.words.de, names) };
  const needs = put(scenario.needs, names);
  const g = functionOf(parse(needs), VARS3, 'g');
  const valueStation = (id: string, row: number, after?: string) => {
    const value = evaluate(e, rowValues(VARS3, row)) ? '1' : '0';
    return logicStation('number', {
      id,
      title: t(`$f$ at $${setting(row)}$`, `$f$ bei $${setting(row)}$`),
      question: t(`What is $f$ for $${setting(row)}$? One bit.`, `Was ist $f$ für $${setting(row)}$? Ein Bit.`),
      check: { value, format: { base: 2, width: 1, representation: 'unsigned' } },
      placeholder: '0',
      ...(after ? { after: [after] } : {}),
      cards: ['precedence'],
      hints: [
        t('Put the values in for the letters.', 'Setz die Werte für die Buchstaben ein.'),
        { text: t('Then NOT first, AND next, OR last.', 'Dann zuerst NICHT, danach UND, zuletzt ODER.'), card: 'precedence' },
        t(`$f = ${value}$`, `$f = ${value}$`),
      ],
      solution: t(`$f = ${value}$`, `$f = ${value}$`),
    });
  };
  return {
    intro: INTRO,
    scenario: t(`$f = ${written}$, with the inputs $c$, $b$, $a$.`, `$f = ${written}$, mit den Eingängen $c$, $b$, $a$.`),
    parts: [
      {
        title: t('a) Where the brackets go', 'a) Wohin die Klammern gehören'),
        stations: [
          choiceStation(random, {
            id: 'brackets',
            title: t('How is $f$ read?', 'Wie wird $f$ gelesen?'),
            question: t('Which of these is $f$ with all its brackets?', 'Welcher davon ist $f$ mit allen Klammern?'),
            right: t(`$${put(scenario.bracketed, names)}$`, `$${put(scenario.bracketed, names)}$`),
            wrong: scenario.wrong.map((w) => ({ text: t(`$${put(w.latex, names)}$`, `$${put(w.latex, names)}$`), why: w.why })),
            cards: ['precedence'],
            hints: [
              t('Which operator binds most strongly?', 'Welche Verknüpfung bindet am stärksten?'),
              { text: t('NOT before AND before OR, as times before plus.', 'NICHT vor UND vor ODER, wie Punkt vor Strich.'), card: 'precedence' },
              t('A NOT belongs to the input right behind it only.', 'Ein NICHT gehört nur zum Eingang direkt dahinter.'),
            ],
            solution: t(`$f = ${put(scenario.bracketed, names)}$`, `$f = ${put(scenario.bracketed, names)}$`),
          }),
        ],
      },
      {
        title: t('b) Evaluating', 'b) Auswerten'),
        stations: [valueStation('first', r1, 'brackets'), valueStation('second', r2, 'first')],
      },
      {
        title: t('c) Brackets where they are needed', 'c) Klammern, wo sie nötig sind'),
        stations: [
          logicStation('expression', {
            id: 'words',
            title: t('From words', 'Aus Worten'),
            question: t(`Write $g$: ${words.en}`, `Schreib $g$: ${words.de}`),
            check: { function: g, form: 'any', example: needs },
            after: ['second'],
            cards: ['precedence', 'operators'],
            hints: [
              t('What is done first? It may need brackets to be done first.', 'Was wird zuerst gemacht? Es braucht vielleicht Klammern, damit es zuerst gemacht wird.'),
              { text: t('Without brackets, AND is done before OR and NOT before both.', 'Ohne Klammern wird UND vor ODER gemacht und NICHT vor beiden.'), card: 'precedence' },
              t(`$g = ${needs}$`, `$g = ${needs}$`),
            ],
            solution: t(`$g = ${needs}$`, `$g = ${needs}$`),
          }),
        ],
      },
    ],
    further: [],
    cards: [PRECEDENCE, OPERATORS],
  };
}

export const PRECEDENCE_LESSON = defineGenerator({
  id: 'precedence',
  family: 'D5',
  title: t('Evaluating expressions, precedence', 'Ausdrücke auswerten, Vorrangregeln'),
  summary: t('NOT before AND before OR: where the brackets go, and values put in.', 'NICHT vor UND vor ODER: wohin die Klammern gehören, und Werte eingesetzt.'),
  given: ANY,
  scenarios: SCENARIOS,
  make: makePrecedence,
});
