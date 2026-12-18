import type { Subject } from '@sdk/subject';
import type { Language, Localized } from '@sdk/text';
import type { PackJson } from '../format/build';
import { INLINE_BLOCKS } from '../format/kinds';
import type { Data } from '../format/lesson';
import { localesOf, type Locales } from '../interpreter/locales';

/**
 * A pack's Formelsammlung as the app shows it (spec/book.md): chapters of topics, each topic its
 * blocks (from the chapter's YAML) and its text per language (from the chapter's Markdown), cut
 * into pieces the page draws in order. A topic's card is the pieces marked `card`. The build has
 * checked the book, so this reads it without checking again.
 */

/** A piece of a topic's (or a chapter introduction's) text, in the order the Markdown has it. */
export type Piece =
  /** Markdown prose: paragraphs, lists, quotes. */
  | { kind: 'prose'; markdown: string }
  /** `{{id}}`: a block of the topic's YAML. */
  | { kind: 'block'; id: string }
  /** A fenced block written in this language only (`note`, `pitfall`, `table` …). */
  | { kind: 'inline'; block: string; markdown: string; card: boolean }
  /** `### Title {#id}`: a section of the topic. */
  | { kind: 'section'; id: string; title: string };

export interface Topic {
  id: string;
  /** The chapter it stands in. */
  chapter: string;
  title: Localized;
  /** The topics it builds on, as the YAML writes them; undefined derives them from its lessons. */
  needs?: string[];
  aliases: string[];
  /** Its blocks by id, as the chapter's YAML writes them. */
  blocks: Record<string, Data>;
  /** Its text per language. */
  body: Partial<Record<Language, Piece[]>>;
}

export interface Chapter {
  id: string;
  title: Localized;
  /** The text before its first topic, per language. */
  intro: Partial<Record<Language, Piece[]>>;
  topics: Topic[];
}

export interface Book {
  /** The pack's id: other packs link its topics as `<pack>:<topic>`. */
  pack: string;
  locales: Locales;
  /** The units of the symbols a symbol table names by themselves. */
  symbols: Record<string, { unit?: string }>;
  chapters: Chapter[];
  /** Its images by path (`images/circuit.svg`), as data URLs. */
  images: Record<string, string>;
}

/** The pieces of a chapter's Markdown: its title, its introduction, each topic's title and pieces. */
export function parseChapter(source: string): { title: string; intro: Piece[]; topics: { id: string; title: string; pieces: Piece[] }[] } {
  let title = '';
  const intro: Piece[] = [];
  const topics: { id: string; title: string; pieces: Piece[] }[] = [];
  let pieces = intro;
  let prose: string[] = [];
  let fence: { block: string; card: boolean; marker: string; body: string[] } | undefined;
  const flush = () => {
    const markdown = prose.join('\n').trim();
    if (markdown) pieces.push({ kind: 'prose', markdown });
    prose = [];
  };
  for (const line of source.split('\n')) {
    if (fence) {
      if (line.trim().startsWith(fence.marker) && line.trim().replace(/[`~]/g, '') === '') {
        pieces.push({ kind: 'inline', block: fence.block, markdown: fence.body.join('\n'), card: fence.card });
        fence = undefined;
      } else fence.body.push(line);
      continue;
    }
    const opening = /^(```+|~~~+)\s*(.*)$/.exec(line.trim());
    if (opening && (INLINE_BLOCKS as readonly string[]).includes(opening[2].split(/\s+/)[0])) {
      flush();
      const [block, ...flags] = opening[2].split(/\s+/);
      fence = { block, card: flags.includes('card'), marker: opening[1], body: [] };
      continue;
    }
    const heading = /^(#{1,3})\s+(.*?)\s*$/.exec(line);
    if (heading) {
      flush();
      const id = /\{#([a-z][a-z0-9-]*)\}$/.exec(heading[2])?.[1];
      const name = heading[2].replace(/\s*\{#[^}]*\}$/, '');
      if (heading[1] === '#') title = name;
      else if (heading[1] === '##' && id) {
        pieces = [];
        topics.push({ id, title: name, pieces });
      } else if (heading[1] === '###' && id) pieces.push({ kind: 'section', id, title: name });
      continue;
    }
    const block = /^\{\{([a-z][a-z0-9-]*)\}\}$/.exec(line.trim());
    if (block) {
      flush();
      pieces.push({ kind: 'block', id: block[1] });
      continue;
    }
    prose.push(line);
  }
  flush();
  return { title, intro, topics };
}

/** The book of a built pack, if it has one. */
export function bookOf(pack: PackJson): Book | undefined {
  if (!pack.book) return undefined;
  const locales = localesOf(pack);
  const chapters = pack.book.chapters.map((id): Chapter => {
    const { topics, markdown } = pack.book!.chapter[id];
    const parsed = Object.fromEntries(locales.languages.flatMap((language) => (markdown[language] !== undefined ? [[language, parseChapter(markdown[language])]] : [])));
    const per = <T,>(pick: (p: ReturnType<typeof parseChapter>) => T | undefined) =>
      Object.fromEntries(Object.entries(parsed).flatMap(([language, p]) => {
        const value = pick(p);
        return value === undefined ? [] : [[language, value]];
      }));
    return {
      id,
      title: per((p) => p.title) as Localized,
      intro: per((p) => p.intro),
      topics: Object.entries(topics as Record<string, Data | null>).map(([topic, data]): Topic => ({
        id: topic,
        chapter: id,
        title: per((p) => p.topics.find((t) => t.id === topic)?.title) as Localized,
        ...(Array.isArray(data?.needs) ? { needs: data.needs as string[] } : {}),
        aliases: (data?.aliases ?? []) as string[],
        blocks: (data?.blocks ?? {}) as Record<string, Data>,
        body: per((p) => p.topics.find((t) => t.id === topic)?.pieces),
      })),
    };
  });
  return { pack: pack.pack.id as string, locales, symbols: (pack.book.symbols ?? {}) as Book['symbols'], chapters, images: pack.book.images };
}

/** A link to a topic split: its pack (none for the book's own), the topic, the section. */
export function parseRef(ref: string): { pack?: string; topic: string; section?: string } {
  const [, pack, topic, section] = /^(?:([a-z][a-z0-9-]*):)?([a-z][a-z0-9-]*)(?:#([a-z][a-z0-9-]*))?$/.exec(ref) ?? [];
  return { ...(pack ? { pack } : {}), topic: topic ?? ref, ...(section ? { section } : {}) };
}

/** The topic `id` of `book`, or the one that had it as an id before (`aliases`). */
export function findTopic(book: Book, id: string): Topic | undefined {
  const topics = book.chapters.flatMap((chapter) => chapter.topics);
  return topics.find((t) => t.id === id) ?? topics.find((t) => t.aliases.includes(id));
}

/** The pieces of `topic` in `language` (else the fallback's): all of them, or only its card's. */
export function piecesOf(book: Book, topic: Topic, language: Language, card = false): Piece[] {
  const pieces = topic.body[language] ?? topic.body[book.locales.fallback as Language] ?? Object.values(topic.body)[0] ?? [];
  if (!card) return pieces;
  return pieces.filter((piece) => (piece.kind === 'block' ? topic.blocks[piece.id]?.card === true : piece.kind === 'inline' && piece.card));
}

/** The kind of a block of the YAML: the one key of it that is not `card` or a quick check's field. */
export function blockKind(block: Data): string {
  if (typeof block.quick === 'string') return 'quick';
  return Object.keys(block).find((key) => !['card', 'question', 'expect', 'unit', 'tolerance', 'options'].includes(key)) ?? '';
}

const books = new WeakMap<Subject, Book>();

/** Notes the book a subject's pack has (the interpreter calls it as it makes the subject). */
export const rememberBook = (subject: Subject, book: Book) => books.set(subject, book);

/** The book of `subject`, if its pack has one (a pack of the format 2). */
export const subjectBook = (subject: Subject): Book | undefined => books.get(subject);
