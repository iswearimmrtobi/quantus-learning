import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D20 Nur NAND, nur NOR: a small controller to be built on a board where only one chip type is
 * left. Each scenario gives its rule as an expression of c, b, a (LaTeX), whose minimal DNF and
 * minimal KNF both have two terms or more.
 */

export interface Scenario {
  id: string;
  text: Both;
  output: string;
  expression: string;
}

export default scenarios<Scenario>([
  {
    id: 'fan',
    text: {
      en: 'A fan controller: $c$: it is warm, $b$: a window is open, $a$: the boost button is pressed. The fan runs, $f = 1$, when it is warm and no window is open, or when the button is pressed.',
      de: 'Eine Lüftersteuerung: $c$: Es ist warm, $b$: Ein Fenster ist offen, $a$: Die Boost-Taste ist gedrückt. Der Lüfter läuft, $f = 1$, wenn es warm ist und kein Fenster offen ist, oder wenn die Taste gedrückt ist.',
    },
    output: 'f',
    expression: 'c \\land \\lnot b \\lor a',
  },
  {
    id: 'selector',
    text: {
      en: 'A signal selector: $c$ chooses the source. When $c = 1$ the output $f$ follows $b$, when $c = 0$ it follows $a$.',
      de: 'Ein Signalwähler: $c$ wählt die Quelle. Bei $c = 1$ folgt der Ausgang $f$ dem Eingang $b$, bei $c = 0$ dem Eingang $a$.',
    },
    output: 'f',
    expression: 'c \\land b \\lor \\lnot c \\land a',
  },
  {
    id: 'pump',
    text: {
      en: 'A garden pump: $a$: the tank has water, $b$: the timer is on, $c$: the manual switch is on. The pump runs, $p = 1$, when the tank has water and the timer or the manual switch is on.',
      de: 'Eine Gartenpumpe: $a$: Der Tank hat Wasser, $b$: Die Zeitschaltuhr ist an, $c$: Der Handschalter ist an. Die Pumpe läuft, $p = 1$, wenn der Tank Wasser hat und die Zeitschaltuhr oder der Handschalter an ist.',
    },
    output: 'p',
    expression: 'b \\land a \\lor c \\land a',
  },
]);
