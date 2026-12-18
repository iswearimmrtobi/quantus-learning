import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Katex } from '@quantus/components/Katex';
import { useT } from '@quantus/i18n';
import type { Language } from '@sdk/text';
import { loadEngine } from '../engine/tauri-core';
import { routeHash } from '../route';
import type { Subject } from '../subjects';
import { useSubjects } from '../subjects';
import { useLearnT, useLocalized } from '../texts';
import { BlockView } from './blocks';
import { glossaryOf, type GlossaryEntry } from './glossary';
import { topicLinks, type TopicLinks } from './links';
import { useReadMarks } from './read';
import { searchBook } from './search';
import { findTopic, parseRef, piecesOf, subjectBook, type Book, type Piece, type Topic } from './model';
import type { ProseEnv } from './markdown';
import { Prose } from './Prose';
import { InlineBlock } from './text-blocks';
import { ScopeContext, type BookScope } from './scope';

/**
 * A pack's Formelsammlung (spec/book.md), as its page (`#/<subject>/formulas`) and as a topic's
 * card on a sheet: chapters of topics, the prose written from the Markdown, the blocks drawn from
 * the YAML.
 */

/** The id of a topic's (or a section's) element on the page. */
export const topicAnchor = (topic: string, section?: string) => `topic-${topic}${section ? `-${section}` : ''}`;

/** Where a topic link of `book` leads, and the linked topic's title in `language`. */
export function useProseEnv(book: Book): ProseEnv {
  const { language } = useT();
  const local = useLocalized();
  const subjects = useSubjects();
  return useMemo(
    () => ({
      language,
      topic: (ref: string) => {
        const { pack, topic, section } = parseRef(ref);
        const owner = pack === undefined || pack === book.pack ? book : subjects.map(subjectBook).find((b) => b?.pack === pack);
        const found = owner && findTopic(owner, topic);
        if (!owner || !found) return undefined;
        return { href: routeHash({ kind: 'lessons', subject: owner.pack, tab: 'formulas', card: section ? `${found.id}#${section}` : found.id }), title: local(found.title) };
      },
    }),
    [book, language, local, subjects],
  );
}

/** One piece of a topic's text. */
function PieceView({ piece, scope }: { piece: Piece; scope: BookScope }) {
  switch (piece.kind) {
    case 'prose':
      return <Prose markdown={piece.markdown} env={scope.env} />;
    case 'section':
      return (
        <h4 id={topicAnchor(scope.topic.id, piece.id)} className="learn-book-section">
          <Prose markdown={piece.title} env={scope.env} inline />
        </h4>
      );
    case 'block':
      return <BlockView id={piece.id} />;
    case 'inline':
      return <InlineBlock block={piece.block} markdown={piece.markdown} scope={scope} />;
  }
}

/** A topic's text and blocks: all of them, or (`card`) only those on its card. */
export function TopicBody({ book, topic, card = false }: { book: Book; topic: Topic; card?: boolean }) {
  const { language } = useT();
  const env = useProseEnv(book);
  const scope: BookScope = useMemo(() => ({ book, topic, language: language as Language, env, card }), [book, topic, language, env, card]);
  const pieces = piecesOf(book, topic, language as Language, card);
  return (
    <ScopeContext.Provider value={scope}>
      {pieces.map((piece, index) => (
        <PieceView key={index} piece={piece} scope={scope} />
      ))}
    </ScopeContext.Provider>
  );
}

/** Under a topic on the page: the lessons that practise it, the topics it builds on, those that link it. */
function TopicLinksView({ subject, book, links }: { subject: Subject; book: Book; links: TopicLinks }) {
  const t = useLearnT();
  const local = useLocalized();
  const env = useProseEnv(book);
  const topic = (ref: string) => {
    const target = env.topic(ref);
    return target ? <a href={target.href}>{target.title}</a> : ref;
  };
  const list = <T,>(items: T[], show: (item: T) => ReactNode, key: (item: T) => string) =>
    items.map((item, index) => (
      <span key={key(item)}>
        {index > 0 && ', '}
        {show(item)}
      </span>
    ));
  if (!links.lessons.length && !links.needs.length && !links.linkedFrom.length) return null;
  return (
    <div className="learn-formulary-used learn-book-links">
      {links.lessons.length > 0 && (
        <p>
          {t('formulas.usedIn')}{' '}
          {list(
            links.lessons,
            (lesson) => (
              <a href={routeHash({ kind: 'lesson', subject: subject.id, id: lesson.id })}>
                {lesson.family} {local(lesson.title)}
              </a>
            ),
            (lesson) => lesson.id,
          )}
        </p>
      )}
      {links.needs.length > 0 && (
        <p>
          {t('book.needs')} {list(links.needs, topic, (ref) => ref)}
        </p>
      )}
      {links.linkedFrom.length > 0 && (
        <p>
          {t('book.linkedFrom')} {list(links.linkedFrom, topic, (ref) => ref)}
        </p>
      )}
    </div>
  );
}

/** The glossary of a book under its chapters: each entry with its symbol, the sentence defining it, the way to its topic. */
function Glossary({ subject, book, entries }: { subject: Subject; book: Book; entries: GlossaryEntry[] }) {
  const t = useLearnT();
  const local = useLocalized();
  const env = useProseEnv(book);
  const title = (id: string) => local(findTopic(book, id)!.title);
  return (
    <section id="glossary" className="learn-formulary-chapter learn-book-glossary">
      <h2>{t('book.glossary')}</h2>
      <dl>
        {entries.map((entry) => (
          <div key={`${entry.label}|${entry.topic}`}>
            <dt>
              <a href={routeHash({ kind: 'lessons', subject: subject.id, tab: 'formulas', card: entry.topic })}>
                <Prose markdown={entry.label} env={env} inline />
              </a>
              {entry.symbol && (
                <>
                  {' '}
                  <Katex latex={entry.symbol} />
                </>
              )}
            </dt>
            <dd>
              {entry.sentence && <Prose markdown={entry.sentence} env={env} inline />}
              {entry.sentence && ' '}
              {(entry.sentence || sortLabel(entry.label) !== sortLabel(title(entry.topic))) && <span className="learn-muted">→ {title(entry.topic)}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const sortLabel = (label: string) => label.trim().toLowerCase();

/** A subject's book as its Formelsammlung page; `card` (a topic link) marks and scrolls to that topic. */
export function BookPage({ subject, book, card }: { subject: Subject; book: Book; card?: string }) {
  const t = useLearnT();
  const local = useLocalized();
  const { language } = useT();
  const env = useProseEnv(book);
  const target = card ? parseRef(card) : undefined;
  const current = target && findTopic(book, target.topic)?.id;
  const [query, setQuery] = useState('');
  const [read, markRead] = useReadMarks(book.pack);
  const found = useMemo(() => searchBook(book, query, language as Language), [book, query, language]);
  /** What is being printed: one chapter, whole or only its cards; null prints what the page shows. */
  const [printing, setPrinting] = useState<{ chapter: string; cards: boolean } | null>(null);
  const hasCard = (topic: Topic) => piecesOf(book, topic, language as Language, true).length > 0;
  const chapters = printing
    ? book.chapters.filter((chapter) => chapter.id === printing.chapter).map((chapter) => ({ ...chapter, topics: printing.cards ? chapter.topics.filter(hasCard) : chapter.topics }))
    : book.chapters.map((chapter) => ({ ...chapter, topics: chapter.topics.filter((topic) => found.has(topic.id)) })).filter((chapter) => chapter.topics.length > 0);
  // The glossary follows the search, and is not printed with a chapter.
  const glossary = useMemo(() => glossaryOf(book, language as Language), [book, language]);
  const needle = query.trim().toLowerCase();
  const terms = printing ? [] : glossary.filter((entry) => !needle || `${entry.label} ${entry.sentence ?? ''}`.toLowerCase().includes(needle));
  useEffect(() => {
    if (!printing) return;
    // The circuits and the logic load apart; print once they are drawn, and show the page again after.
    let current = true;
    const done = () => setPrinting(null);
    window.addEventListener('afterprint', done, { once: true });
    void import('./figures').then(() => requestAnimationFrame(() => current && window.print()));
    return () => {
      current = false;
      window.removeEventListener('afterprint', done);
    };
  }, [printing]);
  // The lessons are drawn by the engine to find what they link: the links show once it is loaded.
  const [links, setLinks] = useState<Map<string, TopicLinks>>();
  useEffect(() => {
    let current = true;
    void loadEngine().then(
      () => current && setLinks(topicLinks(subject, book)),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [subject, book]);

  useEffect(() => {
    if (current) document.getElementById(topicAnchor(current, target?.section))?.scrollIntoView({ block: 'start' });
  }, [current, target?.section]);

  return (
    <div className="learn-formulary learn-book">
      <header className="learn-formulary-head">
        <p className="learn-muted">
          <a href={routeHash({ kind: 'lessons', subject: subject.id })}>← {t('formulas.back')}</a>
        </p>
        <h1>
          {t('formulas')}: {local(subject.title)}
        </h1>
        <div className="learn-formulary-tools">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('book.search')} aria-label={t('book.search')} />
          <button type="button" onClick={() => window.print()}>
            {t('formulas.print')}
          </button>
        </div>
      </header>
      <div className="learn-formulary-grid">
        <nav className="learn-formulary-nav" aria-label={t('formulas.chapters')}>
          <ol>
            {chapters.map((chapter) => (
              <li key={chapter.id}>
                <a href={routeHash({ kind: 'lessons', subject: subject.id, tab: 'formulas' })} onClick={(e) => (e.preventDefault(), document.getElementById(`chapter-${chapter.id}`)?.scrollIntoView())}>
                  {local(chapter.title)}
                </a>
                <ol>
                  {chapter.topics.map((topic) => (
                    <li key={topic.id}>
                      <a href={routeHash({ kind: 'lessons', subject: subject.id, tab: 'formulas', card: topic.id })}>{local(topic.title)}</a>
                      {read.has(topic.id) && (
                        <span className="learn-book-read-tick" role="img" aria-label={t('book.read')}>
                          {' '}
                          ✓
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </li>
            ))}
            {terms.length > 0 && (
              <li>
                <a href={routeHash({ kind: 'lessons', subject: subject.id, tab: 'formulas' })} onClick={(e) => (e.preventDefault(), document.getElementById('glossary')?.scrollIntoView())}>
                  {t('book.glossary')}
                </a>
              </li>
            )}
          </ol>
        </nav>
        <div className="learn-formulary-cards">
          {chapters.length === 0 && terms.length === 0 && <p className="learn-muted">{t('book.search.empty', { query })}</p>}
          {chapters.map((chapter) => {
            const intro = chapter.intro[language as Language] ?? chapter.intro[book.locales.fallback as Language] ?? [];
            return (
              <section key={chapter.id} id={`chapter-${chapter.id}`} className="learn-formulary-chapter">
                <h2>{local(chapter.title)}</h2>
                {!printing && (
                  <div className="learn-formulary-tools learn-book-print">
                    <button type="button" onClick={() => setPrinting({ chapter: chapter.id, cards: false })}>
                      {t('book.print.chapter')}
                    </button>
                    <button type="button" onClick={() => setPrinting({ chapter: chapter.id, cards: true })}>
                      {t('book.print.cards')}
                    </button>
                  </div>
                )}
                {!query.trim() && !printing?.cards && intro.map((piece, index) => piece.kind === 'prose' && <Prose key={index} markdown={piece.markdown} env={env} />)}
                {chapter.topics.map((topic) => (
                  <article key={topic.id} id={topicAnchor(topic.id)} className="learn-formulary-card learn-book-topic" aria-current={topic.id === current ? 'true' : undefined}>
                    <header className="learn-book-topic-head">
                      <h3>
                        <Prose markdown={local(topic.title)} env={env} inline />
                      </h3>
                      <label className="learn-book-read">
                        <input type="checkbox" checked={read.has(topic.id)} onChange={(e) => markRead(topic.id, e.target.checked)} /> {t('book.read')}
                      </label>
                    </header>
                    <TopicBody book={book} topic={topic} card={printing?.cards} />
                    {!printing?.cards && links?.get(topic.id) && <TopicLinksView subject={subject} book={book} links={links.get(topic.id)!} />}
                  </article>
                ))}
              </section>
            );
          })}
          {terms.length > 0 && <Glossary subject={subject} book={book} entries={terms} />}
        </div>
      </div>
    </div>
  );
}
