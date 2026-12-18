import type { Language } from '@sdk/text';
import { plain, textAt } from '../interpreter/locales';
import type { Data } from '../format/lesson';
import { blockKind, piecesOf, type Book, type Topic } from './model';

/**
 * What a search of the book looks through (design/platform-v2.md § Around a topic): a topic's
 * title, its text, the names and symbols of its symbol tables, its formulas and derivations, its
 * tables and quick checks, in one language, lower case.
 */
export function topicSearchText(book: Book, topic: Topic, language: Language): string {
  const text = (key: string, under = `book.${topic.chapter}.`) => plain(textAt(book.locales, `${under}${key}`, language)) ?? '';
  const words: string[] = [topic.title[language] ?? topic.title[book.locales.fallback as Language] ?? ''];
  for (const piece of piecesOf(book, topic, language)) {
    if (piece.kind === 'prose' || piece.kind === 'inline') words.push(piece.markdown);
    else if (piece.kind === 'section') words.push(piece.title);
  }
  for (const block of Object.values(topic.blocks)) {
    const kind = blockKind(block);
    const value = block[kind];
    if (kind === 'formula') words.push(String(value));
    else if (kind === 'derivation') for (const step of value as Data[]) words.push(String(step.step), String(step.reason ?? ''));
    else if (kind === 'symbols')
      for (const row of value as (string | Data)[])
        if (typeof row === 'string') words.push(row, text(row, 'book.symbols.'));
        else words.push(String(row.symbol), text(String(row.name)));
    else if (kind === 'table') {
      const table = value as Data;
      words.push(...((table.head ?? []) as string[]).map((key) => text(key)), ...((table.rows ?? []) as unknown[][]).flat().map(String));
    } else if (kind === 'quick') words.push(text(String(block.question)));
  }
  return words.join(' ').replace(/\{term\}/g, '').replace(/\s+/g, ' ').toLowerCase();
}

/** The ids of the topics of `book` whose text holds `query`, as typed but for case and spaces; every topic for an empty query. */
export function searchBook(book: Book, query: string, language: Language): Set<string> {
  const needle = query.trim().replace(/\s+/g, ' ').toLowerCase();
  const topics = book.chapters.flatMap((chapter) => chapter.topics);
  return new Set(topics.filter((topic) => !needle || topicSearchText(book, topic, language).includes(needle)).map((topic) => topic.id));
}
