import { useLearnT } from '../texts';

/** A topic an exam brings together, as its card lists it. */
export interface ExamTopic {
  family: string;
  title: string;
  done: boolean;
}

/**
 * An exam's card on the map: what it brings together, each topic done or not (choosing one shows
 * it on the map), and a way in once all are done; until then why it is still shut.
 */
export function ExamCard({
  title,
  topics,
  href,
  onChooseTopic,
  onClose,
}: {
  title: string;
  topics: ExamTopic[];
  /** Where the exam opens. */
  href: string;
  onChooseTopic(family: string): void;
  onClose(): void;
}) {
  const t = useLearnT();
  const open = topics.every((topic) => topic.done);
  return (
    <section className={open ? 'learn-panel learn-topic learn-exam-card learn-is-open' : 'learn-panel learn-topic learn-exam-card learn-is-waiting'} aria-live="polite">
      <div className="learn-topic-meta">
        <span className="learn-label">{t('exams.kind')}</span>
        <span className={`learn-pill learn-topic-state learn-is-${open ? 'open' : 'waiting'}`}>{t(open ? 'exams.open' : 'exams.shut')}</span>
        <button type="button" className="learn-plain learn-topic-close" onClick={onClose} aria-label={t('close')} title={t('close')}>
          ×
        </button>
      </div>
      <h3>{title}</h3>
      <p>{t(open ? 'exams.ready' : 'exams.why')}</p>
      <ul className="learn-exam-topics">
        {topics.map((topic) => (
          <li key={topic.family}>
            <button type="button" className={topic.done ? 'learn-plain learn-is-done' : 'learn-plain learn-is-waiting'} onClick={() => onChooseTopic(topic.family)}>
              <span aria-hidden="true">{topic.done ? '✓' : '🔒'}</span> <strong>{topic.family}</strong> {topic.title}
              <span className="learn-sr-only">: {t(topic.done ? 'topic.done' : 'exams.notDone')}</span>
            </button>
          </li>
        ))}
      </ul>
      {open ? (
        <div className="learn-topic-actions">
          <a className="learn-button learn-button-primary" href={href}>
            {t('exams.start')}
          </a>
        </div>
      ) : (
        <p className="learn-muted">{t('exams.teacher')}</p>
      )}
    </section>
  );
}
