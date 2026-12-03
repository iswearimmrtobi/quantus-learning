import { useEffect, useMemo, useRef, useState } from 'react';
import type { ExamGenerator } from './exam/model';
import { badges, CLEAN_FOR_THREE, levelOf, points, stars, type Badge } from './game';
import { cleanOf, finished, loadProgress, markLesson, saveProgress, useProgress, type Progress, type SheetProgress } from './progress';
import { routeHash } from './route';
import { SUBJECTS, type Subject } from './subjects';
import { useLearnT, useLocalized } from './texts';
import { examWaitsFor, familiesDone, waitsFor } from './worksheet/families';
import { mapLayout } from './worksheet/map';
import type { WorksheetGenerator } from './worksheet/model';
import { learningPath, type Step } from './worksheet/path';
import { LESSONS } from './worksheets';
import { PRACTICE_ID } from './worksheets/practice';

/**
 * The start page of a subject, under the tabs of every subject: where to go on, the Einführung
 * (folded once the learner is under way), the families as a map along what builds on what, and
 * the exams.
 */
export function LessonList({ subject, game, tab }: { subject: Subject; game: boolean; tab?: 'introduction' }) {
  const t = useLearnT();
  const local = useLocalized();
  const progress = useProgress();
  if (tab === 'introduction') return <IntroductionTab subject={subject} />;
  const { introduction, worksheets, exams } = subject;
  const done = familiesDone(progress, worksheets);
  // While no family is done, the path goes through the Einführung first.
  const steps = learningPath(progress, done.size ? worksheets : [...introduction, ...worksheets]);
  return (
    <nav className="learn-lessons learn-start" aria-label={t('lessons')}>
      <SubjectTabs current={subject} />
      <header className="learn-start-head">
        {/* The tab above names the subject; the heading is for those who read the page by its headings. */}
        <div className="learn-start-intro">
          <h1 className="learn-sr-only">{local(subject.title)}</h1>
          <p className="learn-muted">{local(subject.intro)}</p>
          <Meter done={done.size} total={worksheets.length} label={t('start.topicsDone', { done: String(done.size), total: String(worksheets.length) })} />
        </div>
        {game && <GameBar progress={progress} subject={subject} />}
      </header>
      <Path steps={steps} practice={done.size ? worksheets.filter((w) => done.has(w.family)).map((w) => w.family) : []} />
      <h2>{t('lessons.topics')}</h2>
      <p className="learn-muted">{t('map.intro')}</p>
      <TopicMap key={subject.id} worksheets={worksheets} progress={progress} done={done} game={game} first={steps.find((s) => s.kind !== 'repeat')?.lesson} />
      {exams.length > 0 && (
        <>
          <h2>{t('exams')}</h2>
          <p className="learn-muted">{t('exams.intro')}</p>
          <ExamLinks exams={exams} worksheets={worksheets} done={done} />
        </>
      )}
    </nav>
  );
}

/** The Einführung of a subject, a tab of its own: how to work here, one lesson per kind of interaction. */
function IntroductionTab({ subject }: { subject: Subject }) {
  const t = useLearnT();
  const local = useLocalized();
  const progress = useProgress();
  const { introduction } = subject;
  const done = familiesDone(progress, introduction);
  return (
    <nav className="learn-lessons learn-start" aria-label={t('introduction')}>
      <SubjectTabs current={subject} tab="introduction" />
      <header className="learn-start-head">
        <h1 className="learn-sr-only">{t('introduction')}</h1>
        <p className="learn-muted">{t('introduction.intro')}</p>
        <Meter done={done.size} total={introduction.length} label={t('introduction.count', { done: String(done.size), total: String(introduction.length) })} />
      </header>
      <ul className="learn-intro-list">
        {introduction.map((lesson) => (
          <li key={lesson.id} className={done.has(lesson.family) ? 'learn-is-done' : undefined}>
            <a href={routeHash({ kind: 'lesson', id: lesson.id })}>
              <span className="learn-family">{lesson.family}</span>
              <span className="learn-lesson-title">
                {local(lesson.title)}
                <span className="learn-muted learn-builds-on">{local(lesson.summary)}</span>
              </span>
              {done.has(lesson.family) && (
                <span className="learn-tick" aria-label={t('topic.done')}>
                  ✓
                </span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The tabs above the start page: the Einführung of the subject shown, then every subject. Links,
 * so each has its own address.
 */
function SubjectTabs({ current, tab }: { current: Subject; tab?: 'introduction' }) {
  const t = useLearnT();
  const local = useLocalized();
  const progress = useProgress();
  const first = current === SUBJECTS[0];
  const introDone = familiesDone(progress, current.introduction).size;
  return (
    <div className="learn-subjects">
      {current.introduction.length > 0 && (
        <a
          className="learn-tab-intro"
          href={routeHash({ kind: 'lessons', subject: first ? undefined : current.id, tab: 'introduction' })}
          aria-current={tab === 'introduction' ? 'page' : undefined}
        >
          {t('introduction')}
          <span className="learn-muted learn-tab-count">
            {introDone}/{current.introduction.length}
          </span>
        </a>
      )}
      {SUBJECTS.map((subject, i) => (
        <a
          key={subject.id}
          href={routeHash({ kind: 'lessons', subject: i ? subject.id : undefined })}
          aria-current={subject === current && !tab ? 'page' : undefined}
        >
          {local(subject.title)}
        </a>
      ))}
    </div>
  );
}

/** The level reached with its points, and the badges: earned ones in colour, the rest to aim for. */
function GameBar({ progress, subject }: { progress: Progress; subject: Subject }) {
  const t = useLearnT();
  const local = useLocalized();
  const earned = points(progress);
  const { level, from, to } = levelOf(earned);
  const all = badges({ progress, introduction: subject.introduction, worksheets: subject.worksheets, milestones: subject.milestones });
  const got = all.filter((b) => b.earned).length;
  return (
    <section className="learn-game" aria-label={t('game')}>
      <div className="learn-game-level">
        <span className="learn-game-level-n">{t('game.level', { n: String(level) })}</span>
        <span className="learn-meter-bar" role="progressbar" aria-valuemin={from} aria-valuemax={to} aria-valuenow={earned} aria-label={t('game.level', { n: String(level) })}>
          <span style={{ width: `${(100 * (earned - from)) / (to - from)}%` }} />
        </span>
        <span className="learn-muted">{t('game.points', { points: String(earned), left: String(to - earned), next: String(level + 1) })}</span>
      </div>
      <ul className="learn-badge-row">
        {all.map((badge) => {
          const name = 'title' in badge ? local(badge.title) : t(`badge.${badge.id}`);
          const how = 'how' in badge ? local(badge.how) : t(`badge.${badge.id}.how`);
          return (
            <li key={badge.id} title={`${name}: ${how}`} aria-label={`${name}: ${how}`}>
              <BadgeSign badge={badge} />
            </li>
          );
        })}
      </ul>
      <details className="learn-badges">
        <summary>{t('game.badges', { n: String(got), total: String(all.length) })}</summary>
        <ul>
          {all.map((badge) => (
            <li key={badge.id} className={badge.earned ? 'learn-is-earned' : undefined}>
              <BadgeSign badge={badge} />
              <span>
                <strong>{'title' in badge ? local(badge.title) : t(`badge.${badge.id}`)}</strong>
                <span className="learn-muted learn-builds-on">{'how' in badge ? local(badge.how) : t(`badge.${badge.id}.how`)}</span>
              </span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

function BadgeSign({ badge }: { badge: Badge }) {
  return <span className={badge.earned ? 'learn-game-badge learn-is-earned' : 'learn-game-badge'}>{badge.sign}</span>;
}

/** A slim bar: how much of something is done, with its line. */
function Meter({ done, total, label }: { done: number; total: number; label: string }) {
  return (
    <div className="learn-meter">
      <span className="learn-meter-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={label}>
        <span style={{ width: `${total ? (100 * done) / total : 0}%` }} />
      </span>
      <span className="learn-muted">{label}</span>
    </div>
  );
}

/** The learning path, as cards: where to go on, what comes next, what to repeat, and a mixed practice. */
function Path({ steps, practice }: { steps: Step[]; practice: string[] }) {
  const t = useLearnT();
  const local = useLocalized();
  if (!steps.length && !practice.length) return null;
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
        : local(lesson(step.lesson).summary);
  return (
    <section className="learn-path" aria-label={t('path')}>
      <ul>
        {steps.map((step, i) => (
          <li key={`${step.kind}:${step.lesson}`}>
            <a href={link(step)} className={i === 0 ? 'learn-path-main' : undefined}>
              <span className="learn-path-kind">{t(`path.${step.kind}`)}</span>
              <span className="learn-lesson-title">
                <span className="learn-family">{lesson(step.lesson).family}</span> {local(lesson(step.lesson).title)}
              </span>
              <span className="learn-muted learn-builds-on">{note(step)}</span>
              {step.kind === 'continue' && <ProgressLine done={step.done} total={step.total} />}
            </a>
          </li>
        ))}
        {practice.length > 0 && (
          <li>
            <a href={routeHash({ kind: 'lesson', id: PRACTICE_ID, from: practice })}>
              <span className="learn-path-kind">{t('path.practice')}</span>
              <span className="learn-lesson-title">{t('practice')}</span>
              <span className="learn-muted learn-builds-on">{t('practice.note', { families: practice.join(', ') })}</span>
            </a>
          </li>
        )}
      </ul>
    </section>
  );
}

function ProgressLine({ done, total }: { done: number; total: number }) {
  return (
    <span className="learn-meter-bar" aria-hidden="true">
      <span style={{ width: `${total ? (100 * done) / total : 0}%` }} />
    </span>
  );
}

/** A family's state on the map: done, offered, or waiting for families it builds on. */
type TopicState = 'done' | 'open' | 'waiting';

/** The rows of the map, in px: a node's height, and the room for the lines below it. */
const NODE = 72;
const ROW = 112;

/**
 * The families as a map: a row per depth of what they build on, a line from each to those built
 * on it. A family chosen shows what it teaches below the map, with Start; the one the path goes
 * on with is chosen at first.
 */
function TopicMap({ worksheets, progress, done, game, first }: { worksheets: WorksheetGenerator[]; progress: Progress; done: Set<string>; game: boolean; first?: string }) {
  const t = useLearnT();
  const local = useLocalized();
  const layout = useMemo(() => mapLayout(worksheets.map((w) => w.family)), [worksheets]);
  const byFamily = new Map(worksheets.map((w) => [w.family, w]));
  const stateOf = (family: string): TopicState => (done.has(family) ? 'done' : waitsFor(family, done, worksheets).length ? 'waiting' : 'open');
  const [chosen, setChosen] = useState<string | undefined>(() => worksheets.find((w) => w.id === first)?.family ?? worksheets.find((w) => stateOf(w.family) === 'open')?.family);
  const node = new Map(layout.nodes.map((n) => [n.family, n]));
  const widest = Math.max(1, ...Array.from({ length: layout.rows }, (_, r) => layout.nodes.filter((n) => n.row === r).length));
  const height = (layout.rows - 1) * ROW + NODE;
  const chosenLesson = chosen ? byFamily.get(chosen) : undefined;
  // A topic chosen by hand brings its card into view (on a phone it is below the whole list).
  const card = useRef<HTMLDivElement>(null);
  const picked = useRef(false);
  useEffect(() => {
    if (picked.current) card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [chosen]);
  return (
    <section className="learn-map-wrap">
      <div className="learn-map" style={{ height, ['--learn-map-cols' as string]: widest }}>
        <svg className="learn-map-lines" viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none" aria-hidden="true">
          {layout.edges.map(([from, to]) => {
            const a = node.get(from)!;
            const b = node.get(to)!;
            const [x1, y1, x2, y2] = [a.x * 1000, a.row * ROW + NODE, b.x * 1000, b.row * ROW];
            const mid = (y1 + y2) / 2;
            return (
              <path
                key={`${from}-${to}`}
                d={`M${x1},${y1} C${x1},${mid} ${x2},${mid} ${x2},${y2}`}
                className={done.has(from) ? 'learn-map-line learn-is-done' : 'learn-map-line'}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
        {layout.nodes.map((n) => {
          const lesson = byFamily.get(n.family)!;
          const state = stateOf(n.family);
          return (
            <button
              key={n.family}
              type="button"
              className={`learn-map-node learn-is-${state}`}
              style={{ left: `${n.x * 100}%`, top: n.row * ROW, height: NODE }}
              aria-pressed={chosen === n.family}
              aria-label={`${n.family} ${local(lesson.title)}: ${t(`topic.${state}`)}`}
              onClick={() => {
                picked.current = true;
                setChosen(n.family);
              }}
            >
              <span className="learn-map-code">
                {n.family}
                {state === 'done' && <span className="learn-tick"> ✓</span>}
                {game && stars(progress.lessons[lesson.id]) > 0 && <Stars n={stars(progress.lessons[lesson.id])} />}
              </span>
              <span className="learn-map-title">{local(lesson.title)}</span>
            </button>
          );
        })}
      </div>
      <div ref={card} className="learn-topic-side">{chosenLesson && <TopicCard lesson={chosenLesson} state={stateOf(chosenLesson.family)} progress={progress} done={done} worksheets={worksheets} game={game} />}</div>
    </section>
  );
}

/** A lesson's stars, of three. */
function Stars({ n }: { n: number }) {
  const t = useLearnT();
  return (
    <span className="learn-stars" role="img" aria-label={t('stars', { n: String(n) })} title={t('stars', { n: String(n) })}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= n ? 'learn-star-on' : undefined}>
          {i <= n ? '★' : '☆'}
        </span>
      ))}
    </span>
  );
}

/** The worksheet of `lesson` worked on last, if it is not finished. */
const unfinished = (progress: Progress, lesson: string): SheetProgress | undefined =>
  Object.values(progress.sheets)
    .filter((sheet) => sheet.lesson === lesson && !finished(sheet))
    .sort((a, b) => b.updated - a.updated)[0];

/** The family chosen on the map: what it teaches, what it builds on, how far the learner got, Start. */
function TopicCard({
  lesson,
  state,
  progress,
  done,
  worksheets,
  game,
}: {
  lesson: WorksheetGenerator;
  state: TopicState;
  progress: Progress;
  done: Set<string>;
  worksheets: WorksheetGenerator[];
  game: boolean;
}) {
  const t = useLearnT();
  const local = useLocalized();
  const waiting = waitsFor(lesson.family, done, worksheets);
  const record = progress.lessons[lesson.id];
  const sheet = unfinished(progress, lesson.id);
  const count = record?.finished ?? 0;
  const earned = stars(record);
  return (
    <article className={`learn-topic learn-is-${state}`} aria-live="polite">
      <header>
        <span className="learn-family">{lesson.family}</span>
        <h3>{local(lesson.title)}</h3>
        {game && <Stars n={earned} />}
        <span className={`learn-topic-state learn-is-${state}`}>{t(`topic.${state}`)}</span>
      </header>
      <p>{local(lesson.summary)}</p>
      {waiting.length > 0 && <p className="learn-muted">{t('topic.waits', { families: waiting.join(', ') })}</p>}
      {(count > 0 || game) && (
        <p className="learn-muted">
          {count > 0 && (count === 1 ? t('topic.finished.one') : t('topic.finished', { n: String(count) }))}
          {count > 0 && game && ' · '}
          {game && t(`stars.next.${earned}`, { n: String(cleanOf(record)), of: String(CLEAN_FOR_THREE) })}
        </p>
      )}
      <div className="learn-row">
        {sheet && (
          <a className="learn-primary" href={routeHash({ kind: 'lesson', id: lesson.id, seed: sheet.seed, given: sheet.given ?? undefined })}>
            {t('topic.continue', { done: String(sheet.done), total: String(sheet.total) })}
          </a>
        )}
        <a className={sheet ? 'learn-secondary' : 'learn-primary'} href={routeHash({ kind: 'lesson', id: lesson.id })}>
          {count || sheet ? t('topic.again') : t('topic.start')}
        </a>
        <span className="learn-spacer" />
        <MarkDone lesson={lesson} done={done.has(lesson.family)} />
      </div>
    </article>
  );
}

/** Marks a lesson done or not done by hand: to skip what the learner knows, or to take it up again. */
function MarkDone({ lesson, done }: { lesson: WorksheetGenerator; done: boolean }) {
  const t = useLearnT();
  const local = useLocalized();
  const label = t(done ? 'lessons.unmark' : 'lessons.mark', { title: local(lesson.title) });
  return (
    <button
      type="button"
      className={done ? 'learn-mark learn-done' : 'learn-mark'}
      aria-pressed={done}
      aria-label={label}
      title={label}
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
