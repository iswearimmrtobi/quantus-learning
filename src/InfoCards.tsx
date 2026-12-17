import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TopicBody } from './book/BookView';
import { linkedTopic, type LinkedTopic } from './book/linked';
import { CardBody } from './CardBody';
import { routeHash } from './route';
import { useSubject, useSubjects } from './subjects';
import { useLearnT, useLocalized, type Localized } from './texts';
import type { InfoCard } from './worksheet/model';

/** Something a sheet links to open as a card: an info card or a topic of the book. */
export interface CardTarget {
  id: string;
  title: Localized;
}

interface Props {
  cards: InfoCard[];
  /** The topics of the book the sheet links (a pack of the format 2). */
  topics?: string[];
  /** The card shown. */
  open: string;
  onOpen(id: string): void;
  onClose(): void;
  /** Cards only, as a printed Formelsammlung (exam mode, level 4): no way into the book. */
  cardsOnly?: boolean;
}

/** The topics of `refs` the books loaded have, seen from the subject shown. */
export function useLinkedTopics(refs: string[] | undefined): LinkedTopic[] {
  const subject = useSubject();
  const subjects = useSubjects();
  return (refs ?? []).flatMap((ref) => linkedTopic(ref, subject, subjects) ?? []);
}

/** What a sheet links as cards: its info cards and the topics found, with their titles. */
export function useCardTargets(cards: InfoCard[], topics: string[] | undefined): CardTarget[] {
  return [...cards, ...useLinkedTopics(topics).map((t) => ({ id: t.ref, title: t.title }))];
}

/**
 * The info cards of a worksheet (design/layout.md § Info cards): the list on the left, the card on
 * the right, stacked on a phone; an info card drawn by `CardBody` with the way to it in the
 * subject's Formelsammlung; a topic of the book drawn as its card, with "Im Buch öffnen", which
 * shows the whole topic in a side panel without leaving the sheet.
 */
export function InfoCards({ cards, topics, open, onOpen, onClose, cardsOnly = false }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const subject = useSubject();
  const close = useRef<HTMLButtonElement>(null);
  const linked = useLinkedTopics(topics);
  const [full, setFull] = useState<LinkedTopic | null>(null);
  useEffect(() => close.current?.focus(), []);
  const entries: (CardTarget & { body: ReactNode; topic?: LinkedTopic })[] = [
    ...cards.map((card) => ({
      id: card.id,
      title: card.title,
      body: (
        <>
          <CardBody card={card} />
          {!cardsOnly && subject.cards?.some((c) => c.id === card.id) && (
            <p className="learn-muted">
              <a href={routeHash({ kind: 'lessons', subject: subject.id, tab: 'formulas', card: card.id })}>{t('formulas.open')} →</a>
            </p>
          )}
        </>
      ),
    })),
    ...linked.map((topic) => ({
      id: topic.ref,
      title: topic.title,
      topic,
      body: (
        <>
          <TopicBody book={topic.book} topic={topic.topic} card />
          {!cardsOnly && (
            <p>
              <button type="button" className="learn-link" onClick={() => setFull(topic)}>
                {t('book.open')} →
              </button>
            </p>
          )}
        </>
      ),
    })),
  ];
  const entry = entries.find((c) => c.id === open) ?? entries[0];
  if (!entry) return null;
  if (full) return <BookPanel linked={full} onBack={() => setFull(null)} onClose={onClose} />;

  return (
    <div
      className="learn-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cards-title"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="learn-cards">
        <header>
          <h2 id="cards-title">{t('cards')}</h2>
          <button ref={close} onClick={onClose}>
            {t('close')}
          </button>
        </header>
        <nav aria-label={t('cards')}>
          {entries.map((c) => (
            <button key={c.id} aria-current={c.id === entry.id} onClick={() => onOpen(c.id)}>
              {local(c.title)}
            </button>
          ))}
        </nav>
        <article>
          <h3>{local(entry.title)}</h3>
          {entry.body}
        </article>
      </div>
    </div>
  );
}

/** A topic whole, in a panel at the side of the sheet: back to its card, or closed. */
function BookPanel({ linked, onBack, onClose }: { linked: LinkedTopic; onBack(): void; onClose(): void }) {
  const t = useLearnT();
  const local = useLocalized();
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus(), []);
  useEffect(() => {
    if (linked.section) document.getElementById(`topic-${linked.topic.id}-${linked.section}`)?.scrollIntoView?.({ block: 'start' });
  }, [linked]);
  return (
    <div className="learn-overlay learn-book-panel-overlay" onKeyDown={(e) => e.key === 'Escape' && onClose()} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="learn-book-panel" role="dialog" aria-modal="true" aria-labelledby="book-panel-title">
        <header>
          <button ref={back} type="button" onClick={onBack}>
            ← {t('book.back')}
          </button>
          <button type="button" onClick={onClose}>
            {t('close')}
          </button>
        </header>
        <article className="learn-book-topic">
          <h2 id="book-panel-title">{local(linked.title)}</h2>
          <TopicBody book={linked.book} topic={linked.topic} />
          <p className="learn-muted">
            <a href={routeHash({ kind: 'lessons', subject: linked.book.pack, tab: 'formulas', card: linked.ref.replace(/^[a-z][a-z0-9-]*:/, '') })}>{t('formulas.open')} →</a>
          </p>
        </article>
      </aside>
    </div>
  );
}

/** "Infokarte: …", a link that opens a card or a topic's card. */
export function CardLink({ card, onOpen }: { card: CardTarget; onOpen(id: string): void }) {
  const t = useLearnT();
  const local = useLocalized();
  return (
    <button type="button" className="learn-link" onClick={() => onOpen(card.id)}>
      {t('card.link', { title: local(card.title) })}
    </button>
  );
}
