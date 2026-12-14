import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D18 Vereinfachen mit Gesetzen: an expression simplified step by step, each step by a law, down to
 * its minimal DNF. `x`, `y`, `z` stand for the inputs drawn (none in a scenario with its own
 * inputs). `text` is the situation, if any.
 */

export type Step = 'distributive' | 'complement' | 'neutral' | 'absorption' | 'deMorgan' | 'idempotent';

export interface Scenario {
  id: string;
  text?: Both;
  output: string;
  expression: string;
  /** Each step: the expression after it, and the law it uses. */
  steps: { latex: string; law: Step }[];
  /** The result as a minimal DNF. */
  minimal: string;
}

export default scenarios<Scenario>([
  {
    id: 'complement',
    output: 'f',
    expression: 'x \\land y \\lor x \\land \\lnot y',
    steps: [
      { latex: 'x \\land (y \\lor \\lnot y)', law: 'distributive' },
      { latex: 'x \\land 1', law: 'complement' },
      { latex: 'x', law: 'neutral' },
    ],
    minimal: 'x',
  },
  {
    id: 'or-not',
    output: 'f',
    expression: 'x \\lor \\lnot x \\land y',
    steps: [
      { latex: '(x \\lor \\lnot x) \\land (x \\lor y)', law: 'distributive' },
      { latex: '1 \\land (x \\lor y)', law: 'complement' },
      { latex: 'x \\lor y', law: 'neutral' },
    ],
    minimal: 'x \\lor y',
  },
  {
    id: 'de-morgan',
    output: 'f',
    expression: '\\overline{\\lnot x \\lor y} \\lor x \\land y',
    steps: [
      { latex: 'x \\land \\lnot y \\lor x \\land y', law: 'deMorgan' },
      { latex: 'x \\land (\\lnot y \\lor y)', law: 'distributive' },
      { latex: 'x \\land 1', law: 'complement' },
      { latex: 'x', law: 'neutral' },
    ],
    minimal: 'x',
  },
  {
    id: 'door-interlock',
    text: {
      en: 'A machine’s safety door unlocks, $u = 1$, by a rule someone wrote far too long. $c$: the machine is stopped. $b$: the operator holds a key. $a$: the service mode is on.',
      de: 'Die Schutztür einer Maschine entriegelt, $u = 1$, nach einer Regel, die jemand viel zu lang aufgeschrieben hat. $c$: Die Maschine steht. $b$: Der Bediener hat einen Schlüssel. $a$: Der Servicemodus ist an.',
    },
    output: 'u',
    expression: 'c \\land b \\land a \\lor c \\land b \\land \\lnot a \\lor c \\land b',
    steps: [
      { latex: 'c \\land b \\land (a \\lor \\lnot a) \\lor c \\land b', law: 'distributive' },
      { latex: 'c \\land b \\land 1 \\lor c \\land b', law: 'complement' },
      { latex: 'c \\land b \\lor c \\land b', law: 'neutral' },
      { latex: 'c \\land b', law: 'idempotent' },
    ],
    minimal: 'c \\land b',
  },
]);
