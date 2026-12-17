import { useEffect, useMemo } from 'react';
import { useT } from '@quantus/i18n';
import type { Language } from '@sdk/text';
import { routeHash } from '../route';
import type { Subject } from '../subjects';
import { useSubjects } from '../subjects';
import { useLearnT, useLocalized } from '../texts';
import { BlockView } from './blocks';
import { findTopic, parseRef, piecesOf, subjectBook, type Book, type Piece, type Topic } from './model';
import { inlineHtml, proseHtml, type ProseEnv } from './markdown';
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

/** Prose, written from its Markdown. */
export function Prose({ markdown, env, inline = false }: { markdown: string; env: ProseEnv; inline?: boolean }) {
  const html = useMemo(() => (inline ? inlineHtml(markdown, env) : proseHtml(markdown, env)), [markdown, env, inline]);
  return inline ? <span dangerouslySetInnerHTML={{ __html: html }} /> : <div className="learn-prose" dangerouslySetInnerHTML={{ __html: html }} />;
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
      return (
        <div className={`learn-block learn-block-${piece.block}`}>
          <Prose markdown={piece.markdown} env={scope.env} />
        </div>
      );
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

/** A subject's book as its Formelsammlung page; `card` (a topic link) marks and scrolls to that topic. */
export function BookPage({ subject, book, card }: { subject: Subject; book: Book; card?: string }) {
  const t = useLearnT();
  const local = useLocalized();
  const { language } = useT();
  const env = useProseEnv(book);
  const target = card ? parseRef(card) : undefined;
  const current = target && findTopic(book, target.topic)?.id;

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
          <button type="button" onClick={() => window.print()}>
            {t('formulas.print')}
          </button>
        </div>
      </header>
      <div className="learn-formulary-grid">
        <nav className="learn-formulary-nav" aria-label={t('formulas.chapters')}>
          <ol>
            {book.chapters.map((chapter) => (
              <li key={chapter.id}>
                <a href={routeHash({ kind: 'lessons', subject: subject.id, tab: 'formulas' })} onClick={(e) => (e.preventDefault(), document.getElementById(`chapter-${chapter.id}`)?.scrollIntoView())}>
                  {local(chapter.title)}
                </a>
                <ol>
                  {chapter.topics.map((topic) => (
                    <li key={topic.id}>
                      <a href={routeHash({ kind: 'lessons', subject: subject.id, tab: 'formulas', card: topic.id })}>{local(topic.title)}</a>
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ol>
        </nav>
        <div className="learn-formulary-cards">
          {book.chapters.map((chapter) => {
            const intro = chapter.intro[language as Language] ?? chapter.intro[book.locales.fallback as Language] ?? [];
            return (
              <section key={chapter.id} id={`chapter-${chapter.id}`} className="learn-formulary-chapter">
                <h2>{local(chapter.title)}</h2>
                {intro.map((piece, index) => piece.kind === 'prose' && <Prose key={index} markdown={piece.markdown} env={env} />)}
                {chapter.topics.map((topic) => (
                  <article key={topic.id} id={topicAnchor(topic.id)} className="learn-formulary-card learn-book-topic" aria-current={topic.id === current ? 'true' : undefined}>
                    <h3>
                      <Prose markdown={local(topic.title)} env={env} inline />
                    </h3>
                    <TopicBody book={book} topic={topic} />
                  </article>
                ))}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
