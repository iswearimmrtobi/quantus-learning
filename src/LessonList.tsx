import { loadProgress, markLesson, saveProgress, useProgress } from './progress';
import { routeHash } from './route';
import { useLearnT, useLocalized } from './texts';
import { examWaitsFor, familiesDone, waitsFor } from './worksheet/families';
import { learningPath, type Step } from './worksheet/path';
import type { WorksheetGenerator } from './worksheet/model';
import { LESSONS } from './worksheets';
import type { ExamGenerator } from './exam/model';
import { SUBJECTS, type Subject } from './subjects';
import { PRACTICE_ID } from './worksheets/practice';

/**
 * The start page of a subject, under the tabs of every subject: its task families, the ones
 * offered, then the ones that build on families not done yet, still open to anyone who wants to go
 * ahead.
 */
export function LessonList({ subject }: { subject: Subject }) {
  const t = useLearnT();
  const progress = useProgress();
  const { introduction: INTRODUCTION, worksheets: WORKSHEETS, exams: EXAMS } = subject;
  const done = familiesDone(progress, WORKSHEETS);
  const waiting = (lesson: WorksheetGenerator) => waitsFor(lesson.family, done, WORKSHEETS);
  const offered = WORKSHEETS.filter((lesson) => !waiting(lesson).length);
  const later = WORKSHEETS.filter((lesson) => waiting(lesson).length);
  return (
    <nav className="learn-lessons" aria-label={t('lessons')}>
      <SubjectTabs current={subject} />
      <h1>{t('lessons')}</h1>
      <p className="learn-muted">{t('lessons.intro')}</p>
      {/* While no family is done, the path goes through the Einführung first. */}
      <Path steps={learningPath(progress, done.size ? WORKSHEETS : [...INTRODUCTION, ...WORKSHEETS])} />
      <h2>{t('introduction')}</h2>
      <p className="learn-muted">{t('introduction.intro')}</p>
      <LessonLinks lessons={INTRODUCTION} done={familiesDone(progress, INTRODUCTION)} />
      <h2>{t('lessons.topics')}</h2>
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
      {EXAMS.length > 0 && (
        <>
          <h2>{t('exams')}</h2>
          <p className="learn-muted">{t('exams.intro')}</p>
          <ExamLinks exams={EXAMS} worksheets={WORKSHEETS} done={done} />
        </>
      )}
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
        <li key={lesson.id} className="learn-lesson">
          <a href={routeHash({ kind: 'lesson', id: lesson.id })}>
            <span className="learn-family">{lesson.family}</span>
            <span className="learn-lesson-title">
              {local(lesson.title)}
              {waiting && <span className="learn-muted learn-builds-on">{t('lessons.buildsOn', { families: waiting(lesson).join(', ') })}</span>}
            </span>
          </a>
          <MarkDone lesson={lesson} done={done.has(lesson.family)} />
        </li>
      ))}
    </ul>
  );
}

/** Marks a lesson done or not done by hand: to skip what the learner knows, or to take it up again. */
function MarkDone({ lesson, done }: { lesson: WorksheetGenerator; done: boolean }) {
  const t = useLearnT();
  const local = useLocalized();
  return (
    <button
      type="button"
      className={done ? 'learn-mark learn-done' : 'learn-mark'}
      aria-pressed={done}
      aria-label={t(done ? 'lessons.unmark' : 'lessons.mark', { title: local(lesson.title) })}
      title={t(done ? 'lessons.unmark' : 'lessons.mark', { title: local(lesson.title) })}
      onClick={() => saveProgress(markLesson(loadProgress(), lesson.id, !done))}
    >
      {done ? t('lessons.done') : t('lessons.notDone')}
    </button>
  );
}

/** The exams: a link each once the families it uses are done; until then their names, and what is missing. */
function ExamLinks({ exams, worksheets, done }: { exams: ExamGenerator[]; worksheets: WorksheetGenerator[]; done: Set<string> }) {
  const t = useLearnT();
  const local = useLocalized();
  return (
    <ul className="learn-exams">
      {exams.map((exam) => {
        const waiting = examWaitsFor(exam.families, done, worksheets);
        const title = (
          <span className="learn-lesson-title">
            {local(exam.title)}
            <span className="learn-muted learn-builds-on">
              {waiting.length ? t('exams.locked', { families: waiting.join(', ') }) : t('exams.uses', { families: exam.families.join(', ') })}
            </span>
          </span>
        );
        return (
          <li key={exam.id}>
            {waiting.length ? (
              <span className="learn-locked" aria-disabled="true">
                <span className="learn-family">E</span>
                {title}
              </span>
            ) : (
              <a href={routeHash({ kind: 'exam', id: exam.id })}>
                <span className="learn-family">E</span>
                {title}
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A tab for each subject: links, so each start page has its own address. */
function SubjectTabs({ current }: { current: Subject }) {
  const local = useLocalized();
  return (
    <div className="learn-subjects">
      {SUBJECTS.map((subject, i) => (
        <a
          key={subject.id}
          href={routeHash({ kind: 'lessons', subject: i ? subject.id : undefined })}
          aria-current={subject === current ? 'page' : undefined}
        >
          {local(subject.title)}
        </a>
      ))}
    </div>
  );
}

/** The learning path: where to go on, what comes next, what to repeat. */
function Path({ steps }: { steps: Step[] }) {
  const t = useLearnT();
  const local = useLocalized();
  if (!steps.length) return null;
  const lesson = (id: string) => LESSONS.find((w) => w.id === id)!;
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
