import { useEffect, useMemo, useState } from 'react';
import { BookPage } from './book/BookView';
import { subjectBook } from './book/model';
import { CardBody } from './CardBody';
import { formularyOf, searchText } from './formulary';
import { routeHash } from './route';
import type { Subject } from './subjects';
import { useLearnT, useLocalized } from './texts';

/**
 * A subject's Formelsammlung (`#/<subject>/formulas`): every info card of it in chapters, one per
 * milestone, each card whole (its further paragraphs and example unfolded) with the lessons that
 * practise it; a search over the cards, and printing. `card` scrolls to that card. A pack of the
 * format 2 has a book instead (spec/book.md), shown as its chapters of topics.
 */
export function Formulary({ subject, card }: { subject: Subject; card?: string }) {
  const book = subjectBook(subject);
  return book ? <BookPage subject={subject} book={book} card={card} /> : <Cards subject={subject} card={card} />;
}

/** The Formelsammlung of a TypeScript pack: its info cards in chapters, one per milestone. */
function Cards({ subject, card }: { subject: Subject; card?: string }) {
  const t = useLearnT();
  const local = useLocalized();
  const [query, setQuery] = useState('');
  const chapters = useMemo(() => formularyOf(subject), [subject]);
  const needle = query.trim().toLowerCase();
  const shown = chapters
    .map((chapter) => ({ ...chapter, cards: needle ? chapter.cards.filter((entry) => searchText(entry.card, local).includes(needle)) : chapter.cards }))
    .filter((chapter) => chapter.cards.length > 0);
  const chapterId = (index: number) => `chapter-${chapters[index].milestone?.id ?? 'other'}`;

  useEffect(() => {
    if (card) document.getElementById(`card-${card}`)?.scrollIntoView({ block: 'start' });
  }, [card]);

  return (
    <div className="learn-formulary">
      <header className="learn-formulary-head">
        <p className="learn-muted">
          <a href={routeHash({ kind: 'lessons', subject: subject.id })}>← {t('formulas.back')}</a>
        </p>
        <h1>
          {t('formulas')}: {local(subject.title)}
        </h1>
        <p className="learn-muted">{t('formulas.intro')}</p>
        <div className="learn-formulary-tools">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('formulas.search')} aria-label={t('formulas.search')} />
          <button type="button" onClick={() => window.print()}>
            {t('formulas.print')}
          </button>
        </div>
      </header>
      <div className="learn-formulary-grid">
        <nav className="learn-formulary-nav" aria-label={t('formulas.chapters')}>
          <ol>
            {chapters.map((chapter, index) => (
              <li key={chapterId(index)}>
                <a href={`${routeHash({ kind: 'lessons', subject: subject.id, tab: 'formulas' })}`} onClick={(e) => (e.preventDefault(), document.getElementById(chapterId(index))?.scrollIntoView())}>
                  {chapter.milestone ? `${chapter.milestone.sign} ${local(chapter.milestone.title)}` : t('formulas.other')}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="learn-formulary-cards">
          {shown.length === 0 && <p className="learn-muted">{t('formulas.empty', { query })}</p>}
          {shown.map((chapter) => {
            const id = `chapter-${chapter.milestone?.id ?? 'other'}`;
            return (
              <section key={id} id={id} className="learn-formulary-chapter">
                <h2>{chapter.milestone ? `${chapter.milestone.sign} ${local(chapter.milestone.title)}` : t('formulas.other')}</h2>
                {chapter.cards.map(({ card: info, lessons }) => (
                  <article key={info.id} id={`card-${info.id}`} className="learn-formulary-card" aria-current={info.id === card ? 'true' : undefined}>
                    <h3>{local(info.title)}</h3>
                    <CardBody card={info} full />
                    {lessons.length > 0 && (
                      <p className="learn-formulary-used">
                        {t('formulas.usedIn')}{' '}
                        {lessons.map((lesson, index) => (
                          <span key={lesson.id}>
                            {index > 0 && ', '}
                            <a href={routeHash({ kind: 'lesson', subject: subject.id, id: lesson.id })}>
                              {lesson.family} {local(lesson.title)}
                            </a>
                          </span>
                        ))}
                      </p>
                    )}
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
