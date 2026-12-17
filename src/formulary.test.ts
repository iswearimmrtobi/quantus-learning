import katex from 'katex';
import { describe, expect, it } from 'vitest';
import type { Subject } from '@sdk/subject';
import { cardsOf, formularyOf } from './formulary';
import { SEEDS } from './test/family-tests';
import { makeExam } from './worksheet/sheet';
import type { InfoCard } from './worksheet/model';

const SUBJECTS = Object.values(import.meta.glob<Subject>('../content/*/subject.ts', { eager: true, import: 'default' }));

/** Every card the subject's lessons and exams link, over the fingerprints' seeds and every variant. */
function drawn(subject: Subject): Map<string, InfoCard> {
  const cards = new Map<string, InfoCard>();
  for (const lesson of [...subject.introduction, ...subject.worksheets]) for (const card of cardsOf(lesson, SEEDS)) cards.set(card.id, card);
  for (const exam of subject.exams)
    for (const seed of SEEDS) for (const part of makeExam(exam, seed).parts) for (const card of part.worksheet.cards) cards.set(card.id, card);
  return cards;
}

/** Every piece of LaTeX a card holds: its formula, its symbols and units, and the `$…$` of its texts in both languages. */
const latexOf = (card: InfoCard): string[] => [
  ...(card.formula ? [card.formula] : []),
  ...(card.symbols ?? []).flatMap((row) => [row.symbol, ...(row.unit ? [row.unit] : [])]),
  ...[...card.body, ...(card.more ?? []), ...(card.example ? [card.example] : []), ...(card.symbols ?? []).map((row) => row.name)]
    .flatMap((text) => Object.values(text))
    .flatMap((text) => [...text.matchAll(/\$([^$]+)\$/g)].map((m) => m[1])),
];

describe.each(SUBJECTS.map((subject) => [subject.id, subject] as const))('the Formelsammlung of %s', (_, subject) => {
  const index = subject.cards ?? [];
  const cards = drawn(subject);

  it('indexes every card its lessons and exams link, as they link it', () => {
    const indexed = new Map(index.map((card) => [card.id, card]));
    for (const [id, card] of cards) {
      expect(indexed.has(id), `${id} is not in subject.cards`).toBe(true);
      expect(card, id).toEqual(indexed.get(id));
    }
  });

  it('indexes each card once, and only cards some lesson links', () => {
    const ids = index.map((card) => card.id);
    expect(new Set(ids).size, 'a card id twice').toBe(ids.length);
    for (const id of ids) expect(cards.has(id), `${id} is linked from no lesson`).toBe(true);
  });

  it('writes LaTeX KaTeX reads in every card', () => {
    for (const card of index)
      for (const latex of latexOf(card)) expect(() => katex.renderToString(latex.replace(/\\sym\{\w+\}/g, 'x'), { throwOnError: true }), `${card.id}: ${latex}`).not.toThrow();
  });

  it('lists every indexed card in one chapter, with the lessons that link it', () => {
    const listed = formularyOf(subject).flatMap((chapter) => chapter.cards);
    expect(listed.map((entry) => entry.card.id).sort()).toEqual(index.map((card) => card.id).sort());
    for (const entry of listed) expect(entry.lessons.length, entry.card.id).toBeGreaterThan(0);
  });
});
