import type { Localized } from '@sdk/text';
import type { Subject } from './subjects';
import type { InfoCard, WorksheetGenerator } from './worksheet/model';
import { makeSheet } from './worksheet/sheet';

/** The seed every lesson is drawn with to find the cards it links; each variant of what it gives once. */
const SEED = 'formulas';

/** A card of the Formelsammlung and the lessons that link it, in the subject's order. */
export interface FormularyCard {
  card: InfoCard;
  lessons: WorksheetGenerator[];
}

/** A chapter: a milestone's cards, or (`milestone` null) those no milestone's lesson links. */
export interface Chapter {
  milestone: { id: string; sign: string; title: Localized } | null;
  cards: FormularyCard[];
}

/** The subject's own lessons: its Einführung (not the shared one, whose cards are the app's) and its families. */
const lessonsOf = (subject: Subject) => [...subject.introduction, ...subject.worksheets];

/** The cards `lesson` links, drawn once in every variant of what it gives. */
export function cardsOf(lesson: WorksheetGenerator, seeds: string[] = [SEED]): InfoCard[] {
  const found = new Map<string, InfoCard>();
  for (const seed of seeds) for (const variant of lesson.given) for (const card of makeSheet(lesson, seed, variant.id).cards) if (!found.has(card.id)) found.set(card.id, card);
  return [...found.values()];
}

const made = new WeakMap<Subject, Chapter[]>();

/**
 * The Formelsammlung of `subject`: its cards in chapters, one per milestone in their order; a card
 * stands in the first milestone with a family that links it, then in the subject's index order.
 * Cards of the index no lesson links come last, in a chapter of their own; a card a lesson links
 * that the index lacks still stands after the indexed ones.
 */
export function formularyOf(subject: Subject): Chapter[] {
  const known = made.get(subject);
  if (known) return known;
  const entries = new Map<string, FormularyCard>();
  for (const card of subject.cards ?? []) entries.set(card.id, { card, lessons: [] });
  for (const lesson of lessonsOf(subject))
    for (const card of cardsOf(lesson)) {
      const entry = entries.get(card.id) ?? { card, lessons: [] };
      entries.set(card.id, entry);
      if (!entry.lessons.includes(lesson)) entry.lessons.push(lesson);
    }
  const order = [...entries.keys()];
  const chapterOf = (entry: FormularyCard) => {
    const families = new Set(entry.lessons.map((lesson) => lesson.family));
    return subject.milestones.findIndex((milestone) => milestone.families.some((family) => families.has(family)));
  };
  const chapters: Chapter[] = subject.milestones.map(({ id, sign, title }) => ({ milestone: { id, sign, title }, cards: [] }));
  const other: Chapter = { milestone: null, cards: [] };
  for (const id of order) {
    const entry = entries.get(id)!;
    const index = chapterOf(entry);
    (index < 0 ? other : chapters[index]).cards.push(entry);
  }
  const result = [...chapters, other].filter((chapter) => chapter.cards.length > 0);
  made.set(subject, result);
  return result;
}

/** The text a search looks through: the card's title, paragraphs and symbols, in `local`'s language. */
export const searchText = (card: InfoCard, local: (text: Localized) => string): string =>
  [card.title, ...card.body, ...(card.more ?? []), ...(card.example ? [card.example] : []), ...(card.symbols ?? []).map((s) => s.name)]
    .map(local)
    .concat(card.formula ?? '', ...(card.symbols ?? []).map((s) => s.symbol))
    .join(' ')
    .toLowerCase();
