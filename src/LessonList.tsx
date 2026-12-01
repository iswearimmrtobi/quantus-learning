import { useProgress } from './progress';
import { routeHash } from './route';
import { useLearnT, useLocalized } from './texts';
import { familiesDone, waitsFor } from './worksheet/families';
import type { WorksheetGenerator } from './worksheet/model';
import { WORKSHEETS } from './worksheets';

/**
 * The task families, shown for the start page and any route that names none: the ones offered,
 * then the ones that build on families not done yet, still open to anyone who wants to go ahead.
 */
export function LessonList() {
  const t = useLearnT();
  const progress = useProgress();
  const done = familiesDone(progress, WORKSHEETS);
  const waiting = (lesson: WorksheetGenerator) => waitsFor(lesson.family, done, WORKSHEETS);
  const offered = WORKSHEETS.filter((lesson) => !waiting(lesson).length);
  const later = WORKSHEETS.filter((lesson) => waiting(lesson).length);
  return (
    <nav className="learn-lessons" aria-label={t('lessons')}>
      <h1>{t('lessons')}</h1>
      <p className="learn-muted">{t('lessons.intro')}</p>
      <LessonLinks lessons={offered} done={done} />
      {later.length > 0 && (
        <>
          <h2>{t('lessons.later')}</h2>
          <p className="learn-muted">{t('lessons.later.intro')}</p>
          <LessonLinks lessons={later} done={done} waiting={waiting} />
        </>
      )}
    </nav>
  );
}

function LessonLinks({ lessons, done, waiting }: { lessons: WorksheetGenerator[]; done: Set<string>; waiting?(lesson: WorksheetGenerator): string[] }) {
  const t = useLearnT();
  const local = useLocalized();
  return (
    <ul>
      {lessons.map((lesson) => (
        <li key={lesson.id}>
          <a href={routeHash({ kind: 'lesson', id: lesson.id })}>
            <span className="learn-family">{lesson.family}</span>
            <span className="learn-lesson-title">
              {local(lesson.title)}
              {waiting && <span className="learn-muted learn-builds-on">{t('lessons.buildsOn', { families: waiting(lesson).join(', ') })}</span>}
            </span>
            {done.has(lesson.family) && <span className="learn-done">{t('lessons.done')}</span>}
          </a>
        </li>
      ))}
    </ul>
  );
}
