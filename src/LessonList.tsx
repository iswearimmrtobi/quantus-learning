import { routeHash } from './route';
import { useLearnT, useLocalized } from './texts';
import { WORKSHEETS } from './worksheets';

/** The task families, shown for the start page and any route that names none. */
export function LessonList() {
  const t = useLearnT();
  const local = useLocalized();
  return (
    <nav className="learn-lessons" aria-label={t('lessons')}>
      <h1>{t('lessons')}</h1>
      <p className="learn-muted">{t('lessons.intro')}</p>
      <ul>
        {WORKSHEETS.map((lesson) => (
          <li key={lesson.id}>
            <a href={routeHash({ kind: 'lesson', id: lesson.id })}>
              <span className="learn-family">{lesson.family}</span> {local(lesson.title)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
