import type { Localized } from '@sdk/text';
import type { Subject } from '@sdk/subject';
import { findTopic, parseRef, subjectBook, type Book, type Topic } from './model';

/** A topic a sheet links, found in its book: its own pack's, or another's (`electrical:ohm`). */
export interface LinkedTopic {
  /** As the sheet links it. */
  ref: string;
  book: Book;
  topic: Topic;
  section?: string;
  title: Localized;
}

/** The topic `ref` names, seen from `subject`'s sheets; undefined where no book loaded has it. */
export function linkedTopic(ref: string, subject: Subject, subjects: Subject[]): LinkedTopic | undefined {
  const { pack, topic, section } = parseRef(ref);
  const book = pack === undefined || pack === subject.id ? subjectBook(subject) : subjects.map(subjectBook).find((b) => b?.pack === pack);
  const found = book && findTopic(book, topic);
  return book && found ? { ref, book, topic: found, ...(section ? { section } : {}), title: found.title } : undefined;
}
