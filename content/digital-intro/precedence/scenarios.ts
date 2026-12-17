import { scenarios } from '@sdk/scenarios';
import type { Both } from '@sdk/text';

/**
 * D5 Ausdrücke auswerten, Vorrangregeln: the shapes of the expressions drawn, over three inputs
 * put in at random. `x`, `y`, `z` stand for them in the LaTeX; each shape is written without the
 * brackets the rules make needless, the brackets put in, and as it would be read wrongly.
 * `words` is a second expression said in words, which needs brackets to be written.
 */

export interface Reading {
  latex: string;
  why: Both;
}

export interface Scenario {
  id: string;
  /** As written, with as few brackets as the rules allow. */
  written: string;
  /** The same with every bracket the rules put in. */
  bracketed: string;
  /** Wrong readings, each with why. */
  wrong: Reading[];
  /** A second expression in words, and as LaTeX with its brackets. */
  words: Both;
  needs: string;
}

const AND_FIRST: Both = { en: 'AND binds more strongly than OR: it is done first.', de: 'UND bindet stärker als ODER: Es wird zuerst ausgeführt.' };
const NOT_FIRST: Both = { en: 'NOT binds most strongly: it belongs to the input right behind it only.', de: 'NICHT bindet am stärksten: Es gehört nur zu dem Eingang direkt dahinter.' };

export default scenarios<Scenario>([
  {
    id: 'or-and',
    written: 'x \\lor y \\land z',
    bracketed: 'x \\lor (y \\land z)',
    wrong: [{ latex: '(x \\lor y) \\land z', why: AND_FIRST }],
    words: { en: 'First $x$ OR $y$, and the result AND $z$.', de: 'Erst $x$ ODER $y$, und das Ergebnis UND $z$.' },
    needs: '(x \\lor y) \\land z',
  },
  {
    id: 'not-and',
    written: '\\lnot x \\land y \\lor z',
    bracketed: '((\\lnot x) \\land y) \\lor z',
    wrong: [
      { latex: '\\lnot (x \\land y) \\lor z', why: NOT_FIRST },
      { latex: '(\\lnot x) \\land (y \\lor z)', why: AND_FIRST },
    ],
    words: { en: 'NOT of ($x$ AND $y$), then OR $z$.', de: 'NICHT von ($x$ UND $y$), dann ODER $z$.' },
    needs: '\\lnot (x \\land y) \\lor z',
  },
  {
    id: 'and-or-not',
    written: 'x \\land \\lnot y \\lor z',
    bracketed: '(x \\land (\\lnot y)) \\lor z',
    wrong: [
      { latex: 'x \\land (\\lnot y \\lor z)', why: AND_FIRST },
      { latex: 'x \\land \\lnot (y \\lor z)', why: NOT_FIRST },
    ],
    words: { en: '$x$ AND the OR of NOT $y$ and $z$.', de: '$x$ UND das ODER aus NICHT $y$ und $z$.' },
    needs: 'x \\land (\\lnot y \\lor z)',
  },
  {
    id: 'two-ands',
    written: '\\lnot x \\lor y \\land \\lnot z',
    bracketed: '(\\lnot x) \\lor (y \\land (\\lnot z))',
    wrong: [
      { latex: '(\\lnot x \\lor y) \\land \\lnot z', why: AND_FIRST },
      { latex: '\\lnot (x \\lor y \\land \\lnot z)', why: NOT_FIRST },
    ],
    words: { en: 'The OR of NOT $x$ and $y$, then AND NOT $z$.', de: 'Das ODER aus NICHT $x$ und $y$, dann UND NICHT $z$.' },
    needs: '(\\lnot x \\lor y) \\land \\lnot z',
  },
]);
