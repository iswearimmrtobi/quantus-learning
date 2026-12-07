import { hints } from '@sdk/builders';
import type { Named, Station } from '@sdk/model';
import type { Both } from '@sdk/text';

/** What the maths lessons share: the line under the title, and Gesucht. */

export const INTRO: Both = {
  en: 'Work it out on paper and check every step here. Help comes in stages: a thought prompt, then a hint, then the approach.',
  de: 'Rechne auf Papier und prüfe jeden Schritt hier. Hilfe gibt es in Stufen: erst ein Denkanstoß, dann ein Hinweis, dann der Ansatz.',
};

/**
 * A28 "What is asked?": the quantities the task asks for, a line each (from level 2). `asked`
 * says in words what they are.
 */
export const askedStation = (quantities: Named[], asked: Both, after: string[] = []): Station => ({
  id: 'asked',
  kind: 'A28',
  title: { en: 'What is asked?', de: 'Was ist gesucht?' },
  question: {
    en: `The task asks for ${asked.en}. Write down its symbol, a line each.`,
    de: `Gesucht ist ${asked.de}. Schreibe das Formelzeichen auf, eine Zeile je Größe.`,
  },
  check: { type: 'asked', quantities },
  placeholder: quantities[0].symbol,
  after,
  hints: hints(
    { en: 'Read the question again: what are you to work out?', de: 'Lies die Frage noch einmal: Was sollst du ausrechnen?' },
    { en: 'Take the symbol the text or the formula gives it.', de: 'Nimm das Formelzeichen, das der Text oder die Formel ihm gibt.' },
    { en: `Here: $${quantities.map((q) => q.symbol).join(', ')}$.`, de: `Hier: $${quantities.map((q) => q.symbol).join(', ')}$.` },
  ),
  solution: { en: 'The quantities asked:', de: 'Die gesuchten Größen:' },
});

/** Gesucht in a task in words: the unknown, named $x$. */
export const askedX = (unknown: Both, after: string[] = []): Station => ({
  ...askedStation([{ id: 'x', symbol: 'x' }], unknown, after),
  question: {
    en: `The task asks for ${unknown.en}. Call it $x$ and write down its name.`,
    de: `Gesucht ist ${unknown.de}. Nenne die gesuchte Größe $x$ und schreibe den Namen auf.`,
  },
  placeholder: 'x',
});
