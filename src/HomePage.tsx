import { Bar } from './LessonList';
import { PackProblems } from './packs/PackProblems';
import { useProgress } from './progress';
import { routeHash } from './route';
import type { Subject } from './subjects';
import { useLearnT, useLocalized } from './texts';
import { familiesDone } from './worksheet/families';

/** The site's start page: a card per subject, with how far the learner is in it. */
export function HomePage({ subjects, debug }: { subjects: Subject[]; debug: boolean }) {
  const t = useLearnT();
  return (
    <nav className="learn-start" aria-label={t('home.subjects')}>
      <PackProblems debug={debug} />
      <div className="learn-start-scroll">
        <header className="learn-start-lead">
          <h1>{t('title')}</h1>
          <p>{t('home.intro')}</p>
        </header>
        <ul className="learn-card-grid learn-home-subjects">
          {subjects.map((subject) => (
            <li key={subject.id}>
              <SubjectCard subject={subject} />
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

function SubjectCard({ subject }: { subject: Subject }) {
  const t = useLearnT();
  const local = useLocalized();
  const progress = useProgress(subject.id);
  const done = familiesDone(progress, subject.worksheets).size;
  const total = subject.worksheets.length;
  return (
    <a href={routeHash({ kind: 'lessons', subject: subject.id })} className="learn-card">
      <span className="learn-card-title">{local(subject.title)}</span>
      <span className="learn-card-note">{local(subject.intro)}</span>
      <span className="learn-home-progress">
        <Bar done={done} total={total} label={t('home.topics', { done: String(done), total: String(total) })} />
      </span>
    </a>
  );
}
