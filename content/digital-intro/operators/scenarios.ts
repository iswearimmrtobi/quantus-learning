import { and, not, or, v, type Expr } from '@sdk/logic';
import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D2 NICHT, UND, ODER: a device whose output is one of the three operators, or two of them
 * together. Each scenario names its inputs b, a and the output, says the rule in words, and gives
 * sentences whose operator the learner names.
 */

export type Operator = 'not' | 'and' | 'or';

export interface Scenario {
  id: string;
  /** The device and its inputs, with $b$ and $a$ named. */
  text: Both;
  /** The output's name and what it means. */
  output: string;
  outputMeans: Both;
  rule: Both;
  expr: Expr;
  /** A sentence and the operator it says. */
  sentences: { text: Both; operator: Operator }[];
}

const [b, a] = ['b', 'a'].map(v);

export default scenarios<Scenario>([
  {
    id: 'seat-belt',
    text: {
      en: 'A car warns when the driver has not fastened the seat belt. $b$: the ignition is on. $a$: the belt is fastened.',
      de: 'Ein Auto warnt, wenn der Fahrer nicht angeschnallt ist. $b$: Die Zündung ist an. $a$: Der Gurt ist eingerastet.',
    },
    output: 'w',
    outputMeans: { en: 'the warning lamp lights', de: 'die Warnlampe leuchtet' },
    rule: { en: 'The lamp lights when the ignition is on and the belt is not fastened.', de: 'Die Lampe leuchtet, wenn die Zündung an ist und der Gurt nicht eingerastet ist.' },
    expr: and(b, not(a)),
    sentences: [
      { text: { en: 'The belt is not fastened.', de: 'Der Gurt ist nicht eingerastet.' }, operator: 'not' },
      { text: { en: 'The lamp lights when the driver’s or the passenger’s belt is open.', de: 'Die Lampe leuchtet, wenn der Gurt des Fahrers oder der des Beifahrers offen ist.' }, operator: 'or' },
      { text: { en: 'The engine starts only with the key turned and the brake pressed.', de: 'Der Motor startet nur bei gedrehtem Schlüssel und getretener Bremse.' }, operator: 'and' },
    ],
  },
  {
    id: 'safe',
    text: {
      en: 'A bank safe has two locks, one key with the manager and one with the cashier. $b$: the manager’s key is turned. $a$: the cashier’s key is turned.',
      de: 'Ein Banksafe hat zwei Schlösser, einen Schlüssel hat die Filialleiterin, einen der Kassierer. $b$: Der Schlüssel der Leiterin ist gedreht. $a$: Der Schlüssel des Kassierers ist gedreht.',
    },
    output: 'o',
    outputMeans: { en: 'the door opens', de: 'die Tür öffnet' },
    rule: { en: 'The door opens only when both keys are turned.', de: 'Die Tür öffnet nur, wenn beide Schlüssel gedreht sind.' },
    expr: and(b, a),
    sentences: [
      { text: { en: 'The cashier’s key is not turned.', de: 'Der Schlüssel des Kassierers ist nicht gedreht.' }, operator: 'not' },
      { text: { en: 'The alarm sounds when the door is forced or the glass breaks.', de: 'Der Alarm geht los, wenn die Tür aufgebrochen wird oder das Glas bricht.' }, operator: 'or' },
      { text: { en: 'The door opens when both keys are turned.', de: 'Die Tür öffnet, wenn beide Schlüssel gedreht sind.' }, operator: 'and' },
    ],
  },
  {
    id: 'safe-alarm',
    text: {
      en: 'The same safe has a silent alarm. $b$: the door is open. $a$: it is outside opening hours.',
      de: 'Derselbe Safe hat einen stillen Alarm. $b$: Die Tür ist offen. $a$: Es ist außerhalb der Öffnungszeit.',
    },
    output: 'm',
    outputMeans: { en: 'the alarm goes to the police', de: 'der Alarm geht an die Polizei' },
    rule: { en: 'The alarm goes off when the door is open outside opening hours.', de: 'Der Alarm geht los, wenn die Tür außerhalb der Öffnungszeit offen ist.' },
    expr: and(b, a),
    sentences: [
      { text: { en: 'It is not opening hours.', de: 'Es ist nicht Öffnungszeit.' }, operator: 'not' },
      { text: { en: 'The alarm goes to the police or to the security firm, whichever answers.', de: 'Der Alarm geht an die Polizei oder an den Sicherheitsdienst, je nachdem, wer sich meldet.' }, operator: 'or' },
      { text: { en: 'The door is open and it is outside opening hours.', de: 'Die Tür ist offen und es ist außerhalb der Öffnungszeit.' }, operator: 'and' },
    ],
  },
  {
    id: 'seat-belt-both',
    text: {
      en: 'The car warns for the front passenger too. $b$: the driver’s belt is fastened. $a$: the passenger’s belt is fastened (an empty seat counts as fastened).',
      de: 'Das Auto warnt auch für den Beifahrer. $b$: Der Gurt des Fahrers ist eingerastet. $a$: Der Gurt des Beifahrers ist eingerastet (ein leerer Sitz zählt als eingerastet).',
    },
    output: 'w',
    outputMeans: { en: 'the warning lamp lights', de: 'die Warnlampe leuchtet' },
    rule: { en: 'The lamp lights when the driver’s belt is not fastened or the passenger’s belt is not fastened.', de: 'Die Lampe leuchtet, wenn der Gurt des Fahrers nicht eingerastet ist oder der des Beifahrers nicht eingerastet ist.' },
    expr: or(not(b), not(a)),
    sentences: [
      { text: { en: 'The driver’s belt is not fastened.', de: 'Der Gurt des Fahrers ist nicht eingerastet.' }, operator: 'not' },
      { text: { en: 'The lamp lights when one belt or the other is open.', de: 'Die Lampe leuchtet, wenn der eine oder der andere Gurt offen ist.' }, operator: 'or' },
      { text: { en: 'The lamp is off when both belts are fastened.', de: 'Die Lampe ist aus, wenn beide Gurte eingerastet sind.' }, operator: 'and' },
    ],
  },
]);
