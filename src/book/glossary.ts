import type { Language } from '@sdk/text';
import type { Data } from '../format/lesson';
import { plain, textAt } from '../interpreter/locales';
import { blockKind, piecesOf, type Book } from './model';

/**
 * The book's glossary, generated (design/platform-v2.md § Around a topic): the terms marked
 * `**word**{term}` with the sentence that defines them, the topics' titles, and the names in the
 * symbol tables with their symbols, each pointing to the topic where it is defined, in one
 * language, in alphabetical order. A word that is several of these is one entry.
 */
export interface GlossaryEntry {
  /** As written: a term or a title in Markdown, a symbol's name. */
  label: string;
  /** The topic it points to: where the term is marked, the topic titled so, or the first with the symbol. */
  topic: string;
  /** The symbol in LaTeX, for a name of a symbol table. */
  symbol?: string;
  /** The sentence around a term, in Markdown. */
  sentence?: string;
}

/** The sentences of a paragraph: cut after `.`, `!` or `?` and a space, outside `$…$` and `{…}`, not after a one-letter abbreviation (`z. B.`). */
export function sentencesOf(paragraph: string): string[] {
  const text = paragraph.replace(/\s+/g, ' ').trim();
  const sentences: string[] = [];
  let start = 0;
  let math = false;
  let braces = 0;
  for (let k = 0; k < text.length; k++) {
    const c = text[k];
    if (c === '$') math = !math;
    else if (c === '{' && !math) braces++;
    else if (c === '}' && !math) braces = Math.max(0, braces - 1);
    else if ('.!?'.includes(c) && !math && braces === 0 && text[k + 1] === ' ') {
      const word = /(\S+)$/.exec(text.slice(start, k))?.[1] ?? '';
      if (c === '.' && /^\p{L}$/u.test(word)) continue;
      sentences.push(text.slice(start, k + 1));
      start = k + 2;
    }
  }
  if (start < text.length) sentences.push(text.slice(start));
  return sentences;
}

const TERM = /\*\*([^*]+?)\*\*\{term\}/g;

/** The plain text a label sorts by: no Markdown, no LaTeX delimiters. */
const sortKey = (label: string) => label.replace(/[*_$\\{}]/g, '').trim();

/** The glossary of `book` in `language`. */
export function glossaryOf(book: Book, language: Language): GlossaryEntry[] {
  const entries = new Map<string, GlossaryEntry>();
  const add = (entry: GlossaryEntry) => {
    const key = sortKey(entry.label).toLocaleLowerCase(language);
    const known = entries.get(key);
    if (!known) entries.set(key, entry);
    else {
      // The first found keeps its topic and label; the others add what it lacks.
      if (!known.symbol && entry.symbol) known.symbol = entry.symbol;
      if (!known.sentence && entry.sentence) known.sentence = entry.sentence;
    }
  };
  const topics = book.chapters.flatMap((chapter) => chapter.topics);
  const text = (key: string) => plain(textAt(book.locales, key, language));

  for (const topic of topics)
    for (const piece of piecesOf(book, topic, language)) {
      if (piece.kind !== 'prose' && piece.kind !== 'inline') continue;
      for (const paragraph of piece.markdown.split(/\n\s*\n/))
        for (const sentence of sentencesOf(paragraph)) for (const [, term] of sentence.matchAll(TERM)) add({ label: term, topic: topic.id, sentence });
    }
  for (const topic of topics) {
    const title = topic.title[language] ?? topic.title[book.locales.fallback as Language];
    if (title) add({ label: title, topic: topic.id });
  }
  for (const topic of topics)
    for (const block of Object.values(topic.blocks)) {
      if (blockKind(block) !== 'symbols') continue;
      for (const row of block.symbols as (string | Data)[]) {
        const [symbol, name] = typeof row === 'string' ? [row, text(`book.symbols.${row}`)] : [String(row.symbol), text(`book.${topic.chapter}.${String(row.name)}`)];
        if (name) add({ label: name, topic: topic.id, symbol });
      }
    }

  return [...entries.values()].sort((a, b) => sortKey(a.label).localeCompare(sortKey(b.label), language, { sensitivity: 'base' }));
}
