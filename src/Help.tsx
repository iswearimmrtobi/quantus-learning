import { useEffect, useRef } from 'react';
import { routeHash } from './route';
import { LEVELS } from './settings';
import { useLearnT, useLocalized } from './texts';
import { introductionOf, levelText, useSubject } from './subjects';

/**
 * "How it works", from the header: the Einführung, the levels (with the settings' own texts),
 * links that give the same task, exam mode, and where progress is kept. What a worksheet asks is
 * taught by the Einführung itself; this is what lies around the worksheets.
 */
export function Help({ onClose, onAbout }: { onClose(): void; onAbout(): void }) {
  const t = useLearnT();
  const local = useLocalized();
  const subject = useSubject();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);

  return (
    <div className="learn-overlay" role="dialog" aria-modal="true" aria-labelledby="help-title" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="learn-dialog">
        <h2 id="help-title">{t('help.title')}</h2>
        <section>
          <h3>{t('introduction')}</h3>
          <p>{t('help.introduction')}</p>
          <ul>
            {introductionOf(subject).map((lesson) => (
              <li key={lesson.id}>
                <a href={routeHash({ kind: 'lesson', subject: subject.id, id: lesson.id })} onClick={onClose}>
                  {lesson.family} {local(lesson.title)}
                </a>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3>{t('help.levels.title')}</h3>
          <p>{t('help.levels')}</p>
          <ul>
            {LEVELS.map((level) => (
              <li key={level}>
                <strong>{local(levelText(subject, level).name)}</strong>: {local(levelText(subject, level).meaning)}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3>{t('help.links.title')}</h3>
          <p>{t('help.links')}</p>
        </section>
        <section>
          <h3>{t('exams')}</h3>
          <p>{t('help.exams')}</p>
        </section>
        <section>
          <h3>{t('progress')}</h3>
          <p>{t('help.progress')}</p>
        </section>
        <div className="learn-dialog-actions">
          <button onClick={onAbout}>
            {t('about')}
          </button>
          <button ref={button} className="learn-primary" onClick={onClose}>
            {t('close')}
          </button>
        </div>
      </div>
    </div>
  );
}
