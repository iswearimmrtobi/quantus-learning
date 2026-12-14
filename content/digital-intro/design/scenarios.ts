import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D36 Vom Text zur Schaltung: a small circuit said in words. Each scenario names its inputs (most
 * significant first) and its output, says what it does, and gives the function as an expression
 * (LaTeX) for checking.
 */

export interface Scenario {
  id: string;
  inputs: string[];
  output: string;
  text: Both;
  expression: string;
}

export default scenarios<Scenario>([
  {
    id: 'half-adder',
    inputs: ['b', 'a'],
    output: 's',
    text: {
      en: 'A half adder adds two bits $b$ and $a$. Its sum bit $s$ is the last digit of $b + a$ in binary.',
      de: 'Ein Halbaddierer addiert zwei Bits $b$ und $a$. Sein Summenbit $s$ ist die letzte Stelle von $b + a$ im Binärsystem.',
    },
    expression: 'b \\oplus a',
  },
  {
    id: 'comparator',
    inputs: ['b', 'a'],
    output: 'e',
    text: {
      en: 'A 1-bit comparator compares the bits $b$ and $a$. Its output $e$ is 1 when they are equal.',
      de: 'Ein 1-Bit-Vergleicher vergleicht die Bits $b$ und $a$. Sein Ausgang $e$ ist 1, wenn sie gleich sind.',
    },
    expression: 'b \\leftrightarrow a',
  },
  {
    id: 'multiplexer',
    inputs: ['c', 'b', 'a'],
    output: 'y',
    text: {
      en: 'A 2:1 multiplexer passes one of two signals on: with $c = 0$ the output $y$ is $a$, with $c = 1$ it is $b$.',
      de: 'Ein 2:1-Multiplexer gibt eines von zwei Signalen weiter: Bei $c = 0$ ist der Ausgang $y$ gleich $a$, bei $c = 1$ gleich $b$.',
    },
    expression: '\\lnot c \\land a \\lor c \\land b',
  },
  {
    id: 'interior-light',
    inputs: ['c', 'b', 'a'],
    output: 'l',
    text: {
      en: 'A car’s interior light, $l = 1$, is on when a door is open ($c$) or its switch is on ($b$), but not while the engine runs ($a$).',
      de: 'Die Innenbeleuchtung eines Autos, $l = 1$, ist an, wenn eine Tür offen ist ($c$) oder ihr Schalter an ist ($b$), aber nicht, solange der Motor läuft ($a$).',
    },
    expression: '(c \\lor b) \\land \\lnot a',
  },
  {
    id: 'two-hand',
    inputs: ['c', 'b', 'a'],
    output: 'p',
    text: {
      en: 'A press closes, $p = 1$, only when both hands press their buttons ($c$ and $b$) and its light curtain is not interrupted ($a$ is 1 when it is).',
      de: 'Eine Presse schließt, $p = 1$, nur wenn beide Hände ihre Tasten drücken ($c$ und $b$) und ihr Lichtvorhang nicht unterbrochen ist ($a$ ist 1, wenn er es ist).',
    },
    expression: 'c \\land b \\land \\lnot a',
  },
]);
