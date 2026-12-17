import { useEffect } from 'react';
import { TopicBody } from '../book/BookView';
import { linkedTopic } from '../book/linked';
import { CardBody } from '../CardBody';
import { useSubject, useSubjects, type Subject } from '../subjects';
import { useLearnT, useLocalized } from '../texts';
import type { InfoCard } from '../worksheet/model';
import type { Drawn } from './task';

/** The info cards and the topics of the book the sheets of `drawn` link, each once. */
export function handoutOf(drawn: Drawn[]): { cards: InfoCard[]; topics: string[] } {
  const cards = new Map<string, InfoCard>();
  const topics = new Set<string>();
  for (const sheet of drawn.flatMap((d) => d.sheets)) {
    for (const card of sheet.worksheet.cards) if (!cards.has(card.id)) cards.set(card.id, card);
    for (const topic of sheet.worksheet.topics ?? []) topics.add(topic);
  }
  return { cards: [...cards.values()], topics: [...topics] };
}

interface Props {
  drawn: Drawn[];
  subject?: Subject;
  /** Called once the cards are drawn, their figures too. */
  onReady?(): void;
}

/**
 * The cards of a lesson as a handout: every info card and every topic's card its sheets link
 * (a class set's groups together), as on the sheet in exam mode, without the way into the book.
 */
export function CardsHandout({ drawn, subject, onReady }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const shown = useSubject();
  const subjects = useSubjects();
  const { cards, topics } = handoutOf(drawn);
  const linked = topics.flatMap((ref) => linkedTopic(ref, subject ?? shown, subjects) ?? []);
  useEffect(() => {
    // The circuits and the logic of the cards load apart; print once they are there.
    let current = true;
    void import('../book/figures').then(() => requestAnimationFrame(() => current && onReady?.()));
    return () => {
      current = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="learn-teacher-handout">
      <h3>
        {t('cards')}: {local(drawn[0].title)}
      </h3>
      {cards.map((card) => (
        <article key={card.id} className="learn-formulary-card">
          <h4>{local(card.title)}</h4>
          <CardBody card={card} />
        </article>
      ))}
      {linked.map((topic) => (
        <article key={topic.ref} className="learn-formulary-card">
          <h4>{local(topic.title)}</h4>
          <TopicBody book={topic.book} topic={topic.topic} card />
        </article>
      ))}
      {!cards.length && !linked.length && <p className="learn-muted">{t('teacher.handout.none')}</p>}
    </div>
  );
}
