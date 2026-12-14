import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D17 Gesetze der Schaltalgebra: a law, its left side shown true by a table, and applied to
 * another expression. `x`, `y`, `z` stand for the inputs drawn. `form` is what the result of
 * applying it must be (multiplied out: a DNF; factored: a KNF; shortened: minimal).
 */

export type Law = 'commutative' | 'associative' | 'distributive' | 'absorption' | 'deMorgan' | 'complement';

export interface Scenario {
  id: string;
  law: Law;
  /** The law, LaTeX. */
  statement: string;
  /** Its left side, for the table, and the parts of it as columns in between. */
  left: string;
  columns: string[];
  /** Applied to another expression: the expression, the form the result is asked in, a right one. */
  apply: { latex: string; form: 'dnf' | 'knf' | 'minimalDnf'; example: string; task: Both };
}

export default scenarios<Scenario>([
  {
    id: 'distributive-and',
    law: 'distributive',
    statement: 'x \\land (y \\lor z) = (x \\land y) \\lor (x \\land z)',
    left: 'x \\land (y \\lor z)',
    columns: ['y \\lor z'],
    apply: {
      latex: 'x \\land (y \\lor \\lnot z)',
      form: 'dnf',
      example: 'x \\land y \\lor x \\land \\lnot z',
      task: { en: 'Multiply it out: an OR of ANDs.', de: 'Multipliziere aus: ein ODER von UNDs.' },
    },
  },
  {
    id: 'distributive-or',
    law: 'distributive',
    statement: 'x \\lor (y \\land z) = (x \\lor y) \\land (x \\lor z)',
    left: 'x \\lor (y \\land z)',
    columns: ['y \\land z'],
    apply: {
      latex: '\\lnot x \\lor (y \\land z)',
      form: 'knf',
      example: '(\\lnot x \\lor y) \\land (\\lnot x \\lor z)',
      task: { en: 'Write it as an AND of ORs.', de: 'Schreib es als UND von ODERs.' },
    },
  },
  {
    id: 'absorption',
    law: 'absorption',
    statement: 'x \\lor (x \\land y) = x',
    left: 'x \\lor x \\land y',
    columns: ['x \\land y'],
    apply: {
      latex: '\\lnot y \\lor (\\lnot y \\land z)',
      form: 'minimalDnf',
      example: '\\lnot y',
      task: { en: 'Shorten it as far as it goes.', de: 'Kürze es so weit wie möglich.' },
    },
  },
  {
    id: 'de-morgan',
    law: 'deMorgan',
    statement: '\\overline{x \\land y} = \\lnot x \\lor \\lnot y',
    left: '\\overline{x \\land y}',
    columns: ['x \\land y'],
    apply: {
      latex: '\\overline{x \\lor \\lnot y}',
      form: 'dnf',
      example: '\\lnot x \\land y',
      task: { en: 'Draw the bar in: no bar over more than one input.', de: 'Zieh den Strich hinein: kein Strich über mehr als einem Eingang.' },
    },
  },
]);
