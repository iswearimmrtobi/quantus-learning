import { and, not, or, v, type Expr } from '@sdk/logic';
import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D4 Schaltungen lesen und zeichnen: a controller of three inputs c, b, a. The figure shows the gate
 * circuit of one output to read; a second output is given in words and drawn by the learner.
 */

export interface Output {
  name: string;
  means: Both;
  expr: Expr;
  /** The gate outputs inside it, as columns in between. */
  inner: Expr[];
}

export interface Scenario {
  id: string;
  /** The device and its inputs $c$, $b$, $a$. */
  text: Both;
  /** The output whose circuit is shown. */
  read: Output;
  /** The output the learner draws, its rule in words. */
  draw: Output & { rule: Both };
}

const [c, b, a] = ['c', 'b', 'a'].map(v);

export default scenarios<Scenario>([
  {
    id: 'alarm',
    text: {
      en: 'A house alarm. $c$: the alarm is armed. $b$: the front door is open. $a$: a window is open.',
      de: 'Eine Alarmanlage im Haus. $c$: Die Anlage ist scharf. $b$: Die Haustür ist offen. $a$: Ein Fenster ist offen.',
    },
    read: { name: 's', means: { en: 'the siren sounds', de: 'die Sirene heult' }, expr: and(c, or(b, a)), inner: [or(b, a)] },
    draw: {
      name: 'l',
      means: { en: 'the lamp “open” on the panel lights', de: 'die Lampe „offen“ am Bedienteil leuchtet' },
      rule: {
        en: 'The lamp lights when the alarm is not armed and a door or window is open.',
        de: 'Die Lampe leuchtet, wenn die Anlage nicht scharf ist und die Tür oder ein Fenster offen ist.',
      },
      expr: and(not(c), or(b, a)),
      inner: [not(c), or(b, a)],
    },
  },
  {
    id: 'alarm-entry',
    text: {
      en: 'A house alarm with an entry delay. $c$: the alarm is armed. $b$: the front door is open. $a$: the code has been typed in.',
      de: 'Eine Alarmanlage mit Eingangsverzögerung. $c$: Die Anlage ist scharf. $b$: Die Haustür ist offen. $a$: Der Code wurde eingetippt.',
    },
    read: { name: 's', means: { en: 'the siren sounds', de: 'die Sirene heult' }, expr: and(c, b, not(a)), inner: [not(a)] },
    draw: {
      name: 'p',
      means: { en: 'the panel beeps', de: 'das Bedienteil piept' },
      rule: { en: 'The panel beeps when the door is open and the code has not been typed in, or when the alarm is armed.', de: 'Das Bedienteil piept, wenn die Tür offen ist und der Code nicht eingetippt wurde, oder wenn die Anlage scharf ist.' },
      expr: or(and(b, not(a)), c),
      inner: [not(a), and(b, not(a))],
    },
  },
  {
    id: 'greenhouse',
    text: {
      en: 'A greenhouse controller. $c$: it is too hot inside. $b$: it is raining. $a$: it is stormy.',
      de: 'Eine Gewächshaussteuerung. $c$: Es ist drinnen zu heiß. $b$: Es regnet. $a$: Es stürmt.',
    },
    read: { name: 'v', means: { en: 'the roof vent opens', de: 'die Dachklappe öffnet' }, expr: and(c, not(or(b, a))), inner: [or(b, a), not(or(b, a))] },
    draw: {
      name: 'w',
      means: { en: 'the side window opens', de: 'das Seitenfenster öffnet' },
      rule: { en: 'The side window opens when it is too hot inside and it is not stormy.', de: 'Das Seitenfenster öffnet, wenn es drinnen zu heiß ist und es nicht stürmt.' },
      expr: and(c, not(a)),
      inner: [not(a)],
    },
  },
  {
    id: 'greenhouse-water',
    text: {
      en: 'The greenhouse waters itself. $c$: the soil is dry. $b$: it is raining. $a$: the button “water now” is pressed.',
      de: 'Das Gewächshaus gießt sich selbst. $c$: Der Boden ist trocken. $b$: Es regnet. $a$: Die Taste „Jetzt gießen“ ist gedrückt.',
    },
    read: { name: 'p', means: { en: 'the pump runs', de: 'die Pumpe läuft' }, expr: or(and(c, not(b)), a), inner: [not(b), and(c, not(b))] },
    draw: {
      name: 'r',
      means: { en: 'the rain barrel’s valve opens', de: 'das Ventil der Regentonne öffnet' },
      rule: { en: 'The valve opens when it is raining or the soil is not dry.', de: 'Das Ventil öffnet, wenn es regnet oder der Boden nicht trocken ist.' },
      expr: or(b, not(c)),
      inner: [not(c)],
    },
  },
]);
