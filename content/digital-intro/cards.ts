import type { InfoCard } from '@sdk/model';

/** The info cards of the digital pack, each linked from the stations where its idea comes up. */

export const TRUTH_TABLE: InfoCard = {
  id: 'truth-table',
  title: { en: 'The truth table', de: 'Die Wahrheitstabelle' },
  body: [
    {
      en: 'A truth table lists every combination of the inputs, one per row, and the output for each. With $n$ inputs there are $2^n$ rows.',
      de: 'Eine Wahrheitstabelle listet jede Kombination der Eingänge auf, eine pro Zeile, und für jede den Ausgang. Mit $n$ Eingängen sind es $2^n$ Zeilen.',
    },
    {
      en: 'The inputs are listed most significant first ($c, b, a$): read as a binary number, a row is its own index. Row 5 is $c = 1, b = 0, a = 1$.',
      de: 'Die Eingänge stehen höchstwertig zuerst ($c, b, a$): Als Binärzahl gelesen ist eine Zeile ihr eigener Index. Zeile 5 ist $c = 1, b = 0, a = 1$.',
    },
  ],
  formula: '5 = (101)_2',
};
