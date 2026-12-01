import { useProgress } from './progress';
import { routeHash } from './route';
import { useLearnT, useLocalized } from './texts';
import { familiesDone, waitsFor } from './worksheet/families';
import { learningPath, type Step } from './worksheet/path';
import type { WorksheetGenerator } from './worksheet/model';
import { WORKSHEETS } from './worksheets';
import { PRACTICE_ID } from './worksheets/practice';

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
      <Path steps={learningPath(progress, WORKSHEETS)} />
      {done.size > 0 && (
        <ul className="learn-practice">
          <li>
            <a href={routeHash({ kind: 'lesson', id: PRACTICE_ID, from: WORKSHEETS.filter((w) => done.has(w.family)).map((w) => w.family) })}>
              <span className="learn-lesson-title">
                {t('practice')}
                <span className="learn-muted learn-builds-on">{t('practice.note', { families: [...done].join(', ') })}</span>
              </span>
            </a>
          </li>
        </ul>
      )}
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

/** The learning path: where to go on, what comes next, what to repeat. */
function Path({ steps }: { steps: Step[] }) {
  const t = useLearnT();
  const local = useLocalized();
  if (!steps.length) return null;
  const lesson = (id: string) => WORKSHEETS.find((w) => w.id === id)!;
  const link = (step: Step) =>
    routeHash(step.kind === 'continue' ? { kind: 'lesson', id: step.lesson, seed: step.seed, given: step.given ?? undefined } : { kind: 'lesson', id: step.lesson });
  const note = (step: Step) =>
    step.kind === 'continue'
      ? t('path.continue.note', { done: String(step.done), total: String(step.total) })
      : step.kind === 'repeat'
        ? step.missed.length === 1
          ? t('path.repeat.one')
          : t('path.repeat.note', { n: String(step.missed.length) })
        : t('path.next.note');
  return (
    <section className="learn-path" aria-label={t('path')}>
      <ul>
        {steps.map((step) => (
          <li key={`${step.kind}:${step.lesson}`}>
            <a href={link(step)} className={step.kind === 'repeat' ? undefined : 'learn-path-main'}>
              <span className="learn-path-kind">{t(`path.${step.kind}`)}</span>
              <span className="learn-lesson-title">
                <span className="learn-family">{lesson(step.lesson).family}</span> {local(lesson(step.lesson).title)}
                <span className="learn-muted learn-builds-on">{note(step)}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
