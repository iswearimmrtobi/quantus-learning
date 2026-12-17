import { and, not, or, v, type Expr } from '@sdk/logic';
import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D1 Aussagen und Wahrheitstabellen: a device whose output is a statement that holds or not,
 * depending on two or three other statements. Each scenario names its statements (a, b, c and the
 * output f), some sentences that are no statements, and the rules the task may draw.
 */

/** A rule: when the output holds, in words, and as an expression of a, b and c. */
export interface Rule {
  inputs: 2 | 3;
  text: Both;
  expr: Expr;
}

export interface Scenario {
  id: string;
  /** The device, for the task's first sentence. */
  device: Both;
  /** The statements a, b, c (c only with three inputs) and f, the output. */
  statements: Record<'a' | 'b' | 'c' | 'f', Both>;
  /** Sentences that are no statements: a question, a command, a wish. */
  notStatements: { text: Both; why: Both }[];
  rules: Rule[];
}

const [a, b, c] = ['a', 'b', 'c'].map(v);

const QUESTION: Both = { en: 'A question is neither true nor false.', de: 'Eine Frage ist weder wahr noch falsch.' };
const COMMAND: Both = { en: 'A command is neither true nor false.', de: 'Eine Aufforderung ist weder wahr noch falsch.' };
const WISH: Both = { en: 'A wish is neither true nor false.', de: 'Ein Wunsch ist weder wahr noch falsch.' };

export default scenarios<Scenario>([
  {
    id: 'bike-light',
    device: { en: 'The front light of an e-bike', de: 'Das Vorderlicht eines E-Bikes' },
    statements: {
      a: { en: 'The switch on the handlebar is on.', de: 'Der Schalter am Lenker ist an.' },
      b: { en: 'The battery is charged.', de: 'Der Akku ist geladen.' },
      c: { en: 'It is dark.', de: 'Es ist dunkel.' },
      f: { en: 'The light is on.', de: 'Das Licht leuchtet.' },
    },
    notStatements: [
      { text: { en: 'Is the battery charged?', de: 'Ist der Akku geladen?' }, why: QUESTION },
      { text: { en: 'Switch the light on!', de: 'Schalte das Licht ein!' }, why: COMMAND },
      { text: { en: 'If only the light were brighter.', de: 'Wäre das Licht doch heller.' }, why: WISH },
    ],
    rules: [
      {
        inputs: 2,
        text: { en: 'The light is on when the switch is on and the battery is charged.', de: 'Das Licht leuchtet, wenn der Schalter an ist und der Akku geladen ist.' },
        expr: and(b, a),
      },
      {
        inputs: 3,
        text: {
          en: 'With its light sensor, the light is on when the battery is charged and the switch is on or it is dark.',
          de: 'Mit seinem Lichtsensor leuchtet das Licht, wenn der Akku geladen ist und der Schalter an ist oder es dunkel ist.',
        },
        expr: and(b, or(a, c)),
      },
    ],
  },
  {
    id: 'phone-charger',
    device: { en: 'A phone on its charger', de: 'Ein Handy an seinem Ladegerät' },
    statements: {
      a: { en: 'The cable is plugged in.', de: 'Das Kabel steckt.' },
      b: { en: 'The power adapter supplies power.', de: 'Das Netzteil liefert Strom.' },
      c: { en: 'The battery is full.', de: 'Der Akku ist voll.' },
      f: { en: 'The phone is charging.', de: 'Das Handy lädt.' },
    },
    notStatements: [
      { text: { en: 'Is the phone charging?', de: 'Lädt das Handy?' }, why: QUESTION },
      { text: { en: 'Plug the cable in!', de: 'Steck das Kabel ein!' }, why: COMMAND },
      { text: { en: 'Hopefully it charges quickly.', de: 'Hoffentlich lädt es schnell.' }, why: WISH },
    ],
    rules: [
      {
        inputs: 2,
        text: { en: 'The phone charges when the cable is plugged in and the adapter supplies power.', de: 'Das Handy lädt, wenn das Kabel steckt und das Netzteil Strom liefert.' },
        expr: and(b, a),
      },
      {
        inputs: 3,
        text: {
          en: 'The phone charges when the cable is plugged in and the adapter supplies power, but not once the battery is full.',
          de: 'Das Handy lädt, wenn das Kabel steckt und das Netzteil Strom liefert, aber nicht mehr, sobald der Akku voll ist.',
        },
        expr: and(not(c), b, a),
      },
    ],
  },
]);
