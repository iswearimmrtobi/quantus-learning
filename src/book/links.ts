import type { Subject } from '../subjects';
import type { Worksheet, WorksheetGenerator } from '../worksheet/model';
import { makeSheet } from '../worksheet/sheet';
import { findTopic, parseRef, type Book, type Piece, type Topic } from './model';

/**
 * The links around a topic of a book (design/platform-v2.md § Around a topic), derived from the
 * pack: the lessons that practise it (those whose sheets link it), the topics it builds on (from
 * the `builds-on` of those lessons, unless its `needs:` names them) and the topics whose text
 * links it with `[[…]]`.
 */
export interface TopicLinks {
  /** The subject's lessons that link it, Einführung first, in the subject's order. */
  lessons: WorksheetGenerator[];
  /** The topics it builds on, as links (`quantities`, `electrical:units`). */
  needs: string[];
  /** The ids of the book's topics whose text links it. */
  linkedFrom: string[];
}

/** The seed every lesson is drawn with to find the topics it links; each variant of what it gives once. */
const SEED = 'formulas';

/** Every topic link of a sheet: its own, its stations', their hints', its frames'. */
export function sheetTopics(sheet: Worksheet): string[] {
  const stations = [...sheet.parts.flatMap((part) => part.stations), ...sheet.further];
  const refs = [
    ...(sheet.topics ?? []),
    ...stations.flatMap((station) => [...(station.cards ?? []), ...station.hints.flatMap((hint) => (hint.card ? [hint.card] : []))]),
    ...Object.values(sheet.figure?.frameCards ?? {}),
  ];
  return [...new Set(refs)];
}

/** The topics of `book` a lesson links, by their ids (aliases resolved), in every variant. */
function lessonTopics(lesson: WorksheetGenerator, book: Book): Set<string> {
  const found = new Set<string>();
  for (const variant of lesson.given) {
    let sheet: Worksheet;
    try {
      sheet = makeSheet(lesson, SEED, variant.id);
    } catch {
      // A lesson that cannot be drawn shows its error card on its sheet; the book goes on without it.
      continue;
    }
    for (const ref of sheetTopics(sheet)) {
      const id = ownTopic(book, ref);
      if (id) found.add(id);
    }
  }
  return found;
}

/** The id of the topic of `book` that `ref` names; undefined for another pack's or none. */
function ownTopic(book: Book, ref: string): string | undefined {
  const { pack, topic } = parseRef(ref);
  return pack === undefined || pack === book.pack ? findTopic(book, topic)?.id : undefined;
}

/** The `[[…]]` links in a topic's text, in every language. */
function crossLinks(topic: Topic): string[] {
  const markdown = (piece: Piece) => (piece.kind === 'prose' || piece.kind === 'inline' ? [piece.markdown] : piece.kind === 'section' ? [piece.title] : []);
  const text = Object.values(topic.body).flatMap((pieces) => pieces!.flatMap(markdown)).join('\n');
  return [...text.matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g)].map((m) => m[1].trim());
}

const made = new WeakMap<Book, Map<string, TopicLinks>>();

/** The links around every topic of `book`, the book of `subject`, by topic id. */
export function topicLinks(subject: Subject, book: Book): Map<string, TopicLinks> {
  const known = made.get(book);
  if (known) return known;
  const topics = book.chapters.flatMap((chapter) => chapter.topics);
  const lessons = [...subject.introduction, ...subject.worksheets];
  const linked = new Map(lessons.map((lesson) => [lesson, lessonTopics(lesson, book)]));
  const links = new Map<string, TopicLinks>(topics.map((topic) => [topic.id, { lessons: lessons.filter((lesson) => linked.get(lesson)!.has(topic.id)), needs: [], linkedFrom: [] }]));

  for (const topic of topics) {
    const own = links.get(topic.id)!;
    if (topic.needs) {
      own.needs = topic.needs;
      continue;
    }
    // What the lessons it is practised in build on, less what those lessons practise themselves.
    const families = new Set(own.lessons.flatMap((lesson) => subject.buildsOn[lesson.family] ?? []));
    const practised = new Set(own.lessons.flatMap((lesson) => [...linked.get(lesson)!]));
    const before = new Set(lessons.filter((lesson) => families.has(lesson.family)).flatMap((lesson) => [...linked.get(lesson)!]));
    own.needs = topics.map((t) => t.id).filter((id) => before.has(id) && !practised.has(id) && id !== topic.id);
  }

  for (const topic of topics)
    for (const ref of new Set(crossLinks(topic).map((ref) => ownTopic(book, ref)))) {
      if (ref && ref !== topic.id) links.get(ref)!.linkedFrom.push(topic.id);
    }

  made.set(book, links);
  return links;
}
