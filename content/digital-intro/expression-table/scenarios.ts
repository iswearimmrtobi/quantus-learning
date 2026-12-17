import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D6 Wahrheitstabelle eines Ausdrucks: a device's output as an expression of c, b, a (LaTeX, read
 * by the SDK), and the parts of it that are worked out first, as columns in between.
 */

export interface Scenario {
  id: string;
  /** The device, its inputs and output. */
  text: Both;
  output: string;
  expression: string;
  columns: string[];
}

export default scenarios<Scenario>([
  {
    id: 'majority',
    text: {
      en: 'Three judges vote on a skating jump with a button each: $c$, $b$, $a$ are 1 for “valid”. The jump counts, $m = 1$, when at least two of them say so.',
      de: 'Drei Kampfrichter stimmen per Taste über einen Sprung ab: $c$, $b$, $a$ sind 1 für „gültig“. Der Sprung zählt, $m = 1$, wenn mindestens zwei das sagen.',
    },
    output: 'm',
    expression: 'c \\land b \\lor c \\land a \\lor b \\land a',
    columns: ['c \\land b', 'c \\land a', 'b \\land a'],
  },
  {
    id: 'lift-door',
    text: {
      en: 'A lift door closes, $d = 1$, when its light barrier is free and the close button is pressed or the waiting time is over. $c$: the light barrier is interrupted. $b$: the close button is pressed. $a$: the waiting time is over.',
      de: 'Eine Aufzugstür schließt, $d = 1$, wenn ihre Lichtschranke frei ist und die Schließtaste gedrückt ist oder die Wartezeit um ist. $c$: Die Lichtschranke ist unterbrochen. $b$: Die Schließtaste ist gedrückt. $a$: Die Wartezeit ist um.',
    },
    output: 'd',
    expression: '\\lnot c \\land (b \\lor a)',
    columns: ['\\lnot c', 'b \\lor a'],
  },
  {
    id: 'veto',
    text: {
      en: 'A committee of three votes, the chair $c$ with a veto: a motion passes, $p = 1$, when the chair agrees and at least one of the others $b$, $a$ does.',
      de: 'Ein Ausschuss aus drei stimmt ab, die Vorsitzende $c$ mit Vetorecht: Ein Antrag geht durch, $p = 1$, wenn die Vorsitzende zustimmt und mindestens eins der anderen Mitglieder $b$, $a$.',
    },
    output: 'p',
    expression: 'c \\land (b \\lor a)',
    columns: ['b \\lor a'],
  },
  {
    id: 'lift-alarm',
    text: {
      en: 'A lift sounds its alarm, $s = 1$, when it moves with the door open, or when the alarm button is pressed. $c$: the lift moves. $b$: the door is closed. $a$: the alarm button is pressed.',
      de: 'Ein Aufzug löst Alarm aus, $s = 1$, wenn er mit offener Tür fährt oder wenn die Alarmtaste gedrückt ist. $c$: Der Aufzug fährt. $b$: Die Tür ist zu. $a$: Die Alarmtaste ist gedrückt.',
    },
    output: 's',
    expression: 'c \\land \\lnot b \\lor a',
    columns: ['\\lnot b', 'c \\land \\lnot b'],
  },
]);
