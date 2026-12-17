import { createContext, useContext } from 'react';
import type { Language } from '@sdk/text';
import { plain, textAt } from '../interpreter/locales';
import type { ProseEnv } from './markdown';
import type { Book, Topic } from './model';

/** The book drawn and the topic each block belongs to: what its blocks read their texts from. */
export interface BookScope {
  book: Book;
  topic: Topic;
  language: Language;
  env: ProseEnv;
  /** Only the card: no quick checks. */
  card: boolean;
}

export const ScopeContext = createContext<BookScope | null>(null);
export const useBookScope = () => useContext(ScopeContext)!;

/** The text of `key` (under `book.<chapter>.`) in the scope's language, else the fallback's; the key where none has it. */
export const blockText = (scope: BookScope, key: string, under = `book.${scope.topic.chapter}.`): string =>
  plain(textAt(scope.book.locales, `${under}${key}`, scope.language)) ?? key;
