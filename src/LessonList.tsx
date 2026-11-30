import { LESSONS } from './lessons';
import { routeHash } from './route';
import { useLearnT, useLocalized } from './texts';

/** The lessons, shown for the start page and any route that names none. */
export function LessonList() {
  const t = useLearnT();
  const local = useLocalized();
  return (
    <nav className="learn-lessons" aria-label={t('lessons')}>
      <h1>{t('lessons')}</h1>
      <p className="learn-muted">{t('lessons.intro')}</p>
      <ul>
        {LESSONS.map((lesson) => (
          <li key={lesson.id}>
            <a href={routeHash({ kind: 'lesson', id: lesson.id })}>{local(lesson.title)}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
