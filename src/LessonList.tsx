import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react';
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

/** The start page of a subject, or its tab of the Einführung, under the tabs. */
export function LessonList({ subject, game, tab }: { subject: Subject; game: boolean; tab?: 'introduction' }) {
  return tab === 'introduction' ? <IntroductionTab subject={subject} /> : <SubjectPage key={subject.id} subject={subject} game={game} />;
}

/**
 * A subject's start page, in two columns: what to learn (the families as a map along what builds
 * on what, the exams) and beside it where to go on, the learner's progress and the topic chosen
 * on the map. Narrow, one column: the path and the progress first, the topic chosen under the map.
 */
function SubjectPage({ subject, game }: { subject: Subject; game: boolean }) {
  const t = useLearnT();
  const local = useLocalized();
  const progress = useProgress();
  const { introduction, worksheets, exams } = subject;
  const done = familiesDone(progress, worksheets);
  // While no family is done, the path goes through the Einführung first.
  const steps = learningPath(progress, done.size ? worksheets : [...introduction, ...worksheets]);
  const stateOf = (family: string): TopicState => (done.has(family) ? 'done' : waitsFor(family, done, worksheets).length ? 'waiting' : 'open');
  const first = steps.find((s) => s.kind !== 'repeat')?.lesson;
  const [chosen, setChosen] = useState<string | undefined>(
    () => worksheets.find((w) => w.id === first)?.family ?? worksheets.find((w) => stateOf(w.family) === 'open')?.family,
  );
  const chosenLesson = worksheets.find((w) => w.family === chosen);
  // A topic chosen by hand brings its card into view where it is not beside the map.
  const card = useRef<HTMLElement>(null);
  const picked = useRef(false);
  useEffect(() => {
    if (picked.current) card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [chosen]);
  const side = useFitToWindow<HTMLElement>();
  return (
    <nav className="learn-start" aria-label={t('lessons')}>
      <SubjectTabs current={subject} />
      <div className="learn-start-grid">
        <div className="learn-start-main">
          <header className="learn-start-lead">
            {/* The tab above names the subject; the heading is for those who read the page by its headings. */}
            <h1 className="learn-sr-only">{local(subject.title)}</h1>
            <p>{local(subject.intro)}</p>
          </header>
          <section className="learn-start-section learn-start-topics">
            <h2>{t('lessons.topics')}</h2>
            <p className="learn-muted">{t('map.intro')}</p>
            <TopicMap
              worksheets={worksheets}
              progress={progress}
              done={done}
              game={game}
              stateOf={stateOf}
              chosen={chosen}
              onChoose={(family) => {
                picked.current = true;
                setChosen(family);
              }}
            />
          </section>
          {exams.length > 0 && (
            <section className="learn-start-section learn-start-exams">
              <h2>{t('exams')}</h2>
              <p className="learn-muted">{t('exams.intro')}</p>
              <ExamLinks exams={exams} worksheets={worksheets} done={done} />
            </section>
          )}
        </div>
        <aside ref={side} className="learn-start-side">
          <Path steps={steps} practice={done.size ? worksheets.filter((w) => done.has(w.family)).map((w) => w.family) : []} />
          <ProgressPanel progress={progress} subject={subject} done={done.size} game={game} />
          {chosenLesson && (
            <TopicCard
              ref={card}
              lesson={chosenLesson}
              state={stateOf(chosenLesson.family)}
              progress={progress}
              done={done}
              worksheets={worksheets}
              game={game}
            />
          )}
        </aside>
      </div>
    </nav>
  );
}

/**
 * The side ends at the window's bottom wherever it starts: before the page has scrolled it starts
 * under the tabs, later it sticks near the top. Its height left is kept in `--learn-side-room`.
 */
function useFitToWindow<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const fit = () => {
      const el = ref.current;
      if (el) el.style.setProperty('--learn-side-room', `${window.innerHeight - Math.max(0, el.getBoundingClientRect().top)}px`);
    };
    fit();
    window.addEventListener('scroll', fit, { passive: true });
    window.addEventListener('resize', fit);
    return () => {
      window.removeEventListener('scroll', fit);
      window.removeEventListener('resize', fit);
    };
  }, []);
  return ref;
}

/** The Einführung of a subject, a tab of its own: how to work here, one lesson per kind of interaction. */
function IntroductionTab({ subject }: { subject: Subject }) {
  const t = useLearnT();
  const local = useLocalized();
  const progress = useProgress();
  const { introduction } = subject;
  const done = familiesDone(progress, introduction);
  return (
    <nav className="learn-start" aria-label={t('introduction')}>
      <SubjectTabs current={subject} tab="introduction" />
      <header className="learn-start-lead">
        <h1 className="learn-sr-only">{t('introduction')}</h1>
        <p>{t('introduction.intro')}</p>
        <Bar done={done.size} total={introduction.length} label={t('introduction.count', { done: String(done.size), total: String(introduction.length) })} />
      </header>
      <ul className="learn-intro-list">
        {introduction.map((lesson) => (
          <li key={lesson.id} className={done.has(lesson.family) ? 'learn-is-done' : undefined}>
            <a href={routeHash({ kind: 'lesson', id: lesson.id })}>
              <span className="learn-card-kind">
                {lesson.family}
                {done.has(lesson.family) && (
                  <span className="learn-tick" aria-label={t('topic.done')}>
                    {' '}
                    ✓
                  </span>
                )}
              </span>
              <span className="learn-card-title">{local(lesson.title)}</span>
              <span className="learn-card-note">{local(lesson.summary)}</span>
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
        <a href={routeHash({ kind: 'lessons', subject: first ? undefined : current.id, tab: 'introduction' })} aria-current={tab === 'introduction' ? 'page' : undefined}>
          {t('introduction')}
          <span className="learn-tab-count">
            {introDone}/{current.introduction.length}
          </span>
        </a>
      )}
      {SUBJECTS.map((subject, i) => (
        <a key={subject.id} href={routeHash({ kind: 'lessons', subject: i ? subject.id : undefined })} aria-current={subject === current && !tab ? 'page' : undefined}>
          {local(subject.title)}
        </a>
      ))}
    </div>
  );
}

/** A bar of how much is done, with its line above it: what is counted on the left, how far on the right. */
function Bar({ done, total, label, value, tone }: { done: number; total: number; label: string; value?: string; tone?: 'amber' }) {
  return (
    <div className="learn-stat">
      <div className="learn-stat-line">
        <span>{label}</span>
        {value && <span className="learn-stat-value">{value}</span>}
      </div>
      <span className={tone ? `learn-bar learn-bar-${tone}` : 'learn-bar'} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={label}>
        <span style={{ width: `${total ? Math.min(100, (100 * done) / total) : 0}%` }} />
      </span>
    </div>
  );
}

/** The learner's progress in the subject: topics done, and with the game parts on, level and badges. */
function ProgressPanel({ progress, subject, done, game }: { progress: Progress; subject: Subject; done: number; game: boolean }) {
  const t = useLearnT();
  const local = useLocalized();
  const total = subject.worksheets.length;
  const earned = points(progress);
  const { level, from, to } = levelOf(earned);
  const all = badges({ progress, introduction: subject.introduction, worksheets: subject.worksheets, milestones: subject.milestones });
  const name = (badge: Badge) => ('title' in badge ? local(badge.title) : t(`badge.${badge.id}`));
  const how = (badge: Badge) => ('how' in badge ? local(badge.how) : t(`badge.${badge.id}.how`));
  return (
    <section className="learn-panel learn-progress-panel" aria-label={t('start.progress')}>
      <h2 className="learn-panel-title">{t('start.progress')}</h2>
      <Bar done={done} total={total} label={t('lessons.topics')} value={`${done} / ${total}`} />
      {game && (
        <>
          <div className="learn-level">
            <Bar done={earned - from} total={to - from} tone="amber" label={t('game.level', { n: String(level) })} value={t('game.pointsOf', { points: String(earned), to: String(to) })} />
            <span className="learn-muted learn-level-next">{t('game.toNext', { left: String(to - earned), next: String(level + 1) })}</span>
          </div>
          <Badges all={all} name={name} how={how} />
        </>
      )}
    </section>
  );
}

/**
 * The badges: folded, their signs side by side; unfolded, under each other with what each is for.
 * The signs glide from one place to the other (FLIP: measured before and after, then moved back
 * and let go), unless the learner asked for less motion.
 */
function Badges({ all, name, how }: { all: Badge[]; name(badge: Badge): string; how(badge: Badge): string }) {
  const t = useLearnT();
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const before = useRef<DOMRect[] | null>(null);
  const signs = () => Array.from(list.current?.querySelectorAll<HTMLElement>('.learn-game-badge') ?? []);
  const toggle = () => {
    before.current = signs().map((sign) => sign.getBoundingClientRect());
    setOpen((was) => !was);
  };
  useLayoutEffect(() => {
    const from = before.current;
    before.current = null;
    if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    signs().forEach((sign, i) => {
      const to = sign.getBoundingClientRect();
      const [dx, dy] = [from[i].left - to.left, from[i].top - to.top];
      if (dx || dy) sign.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)', delay: i * 15 });
    });
  }, [open]);
  const got = all.filter((b) => b.earned).length;
  return (
    <div className="learn-badges">
      <button type="button" className="learn-stat-line learn-badges-toggle" aria-expanded={open} onClick={toggle}>
        <span>{t('game.badgesTitle')}</span>
        <span className="learn-stat-value">
          {got} / {all.length}
          <span className="learn-badges-chevron" aria-hidden="true">
            ▾
          </span>
        </span>
      </button>
      <ul ref={list} className={open ? 'learn-badge-list learn-is-open' : 'learn-badge-list'}>
        {all.map((badge) => (
          <li key={badge.id} className={badge.earned ? 'learn-is-earned' : undefined} title={open ? undefined : `${name(badge)}: ${how(badge)}`}>
            <BadgeSign badge={badge} />
            <span className="learn-badge-text">
              <strong>{name(badge)}</strong>
              <span className="learn-muted">{how(badge)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BadgeSign({ badge }: { badge: Badge }) {
  return <span className={badge.earned ? 'learn-game-badge learn-is-earned' : 'learn-game-badge'}>{badge.sign}</span>;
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
      <h2 className="learn-panel-title">{t('path')}</h2>
      <ul className="learn-path-list">
        {steps.map((step, i) => (
          <li key={`${step.kind}:${step.lesson}`}>
            <a href={link(step)} className={i === 0 ? 'learn-path-main' : undefined}>
              <span className="learn-card-kind">{t(`path.${step.kind}`)}</span>
              <span className="learn-card-title">
                {lesson(step.lesson).family} {local(lesson(step.lesson).title)}
              </span>
              <span className="learn-card-note">{note(step)}</span>
              {step.kind === 'continue' && (
                <span className="learn-bar" aria-hidden="true">
                  <span style={{ width: `${step.total ? (100 * step.done) / step.total : 0}%` }} />
                </span>
              )}
            </a>
          </li>
        ))}
        {practice.length > 0 && (
          <li>
            <a href={routeHash({ kind: 'lesson', id: PRACTICE_ID, from: practice })}>
              <span className="learn-card-kind">{t('path.practice')}</span>
              <span className="learn-card-title">{t('practice')}</span>
              <span className="learn-card-note">{t('practice.note', { families: practice.join(', ') })}</span>
            </a>
          </li>
        )}
      </ul>
    </section>
  );
}

/** A family's state on the map: done, offered, or waiting for families it builds on. */
type TopicState = 'done' | 'open' | 'waiting';

/** The map's nodes are squares, as wide as a column of the widest row allows, within these bounds; and the room for the lines between rows. */
const NODE_MAX = 200;
const NODE_MIN = 120;
const ROW_GAP = 48;
/** From this size on, a node has room for what the topic teaches. */
const NODE_SUMMARY = 150;

/** The families as a map: a row per depth of what they build on, a line from each to those built on it. */
function TopicMap({
  worksheets,
  progress,
  done,
  game,
  stateOf,
  chosen,
  onChoose,
}: {
  worksheets: WorksheetGenerator[];
  progress: Progress;
  done: Set<string>;
  game: boolean;
  stateOf(family: string): TopicState;
  chosen?: string;
  onChoose(family: string): void;
}) {
  const t = useLearnT();
  const local = useLocalized();
  const layout = useMemo(() => mapLayout(worksheets.map((w) => w.family)), [worksheets]);
  const byFamily = new Map(worksheets.map((w) => [w.family, w]));
  const node = new Map(layout.nodes.map((n) => [n.family, n]));
  const widest = Math.max(1, ...Array.from({ length: layout.rows }, (_, r) => layout.nodes.filter((n) => n.row === r).length));
  // The map's width decides the nodes' size, so it is measured and followed.
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    setWidth(element.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const NODE = Math.round(Math.max(NODE_MIN, Math.min(NODE_MAX, width / widest - 16)));
  const ROW = NODE + ROW_GAP;
  const height = (layout.rows - 1) * ROW + NODE;
  return (
    <div ref={box} className="learn-map" style={{ height }}>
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
        const earned = stars(progress.lessons[lesson.id]);
        return (
          <button
            key={n.family}
            type="button"
            className={`learn-map-node learn-is-${state}`}
            style={{ left: `${n.x * 100}%`, top: n.row * ROW, width: NODE, height: NODE }}
            aria-pressed={chosen === n.family}
            aria-label={`${n.family} ${local(lesson.title)}: ${t(`topic.${state}`)}`}
            onClick={() => onChoose(n.family)}
          >
            <span className="learn-map-code">
              <span>
                {n.family}
                {state === 'done' && <span className="learn-tick"> ✓</span>}
              </span>
              {game && earned > 0 && <Stars n={earned} />}
            </span>
            <span className="learn-map-title">{local(lesson.title)}</span>
            {NODE >= NODE_SUMMARY && <span className="learn-map-summary">{local(lesson.summary)}</span>}
          </button>
        );
      })}
    </div>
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
  ref,
  lesson,
  state,
  progress,
  done,
  worksheets,
  game,
}: {
  ref: Ref<HTMLElement>;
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
    <section ref={ref} className={`learn-panel learn-topic learn-is-${state}`} aria-live="polite">
      <div className="learn-topic-meta">
        <span className="learn-panel-title">{lesson.family}</span>
        <span className={`learn-topic-state learn-is-${state}`}>{t(`topic.${state}`)}</span>
        {game && <Stars n={earned} />}
      </div>
      <h3>{local(lesson.title)}</h3>
      <p>{local(lesson.summary)}</p>
      {waiting.length > 0 && <p className="learn-muted">{t('topic.waits', { families: waiting.join(', ') })}</p>}
      {count > 0 && <p className="learn-muted">{count === 1 ? t('topic.finished.one') : t('topic.finished', { n: String(count) })}</p>}
      {game && <p className="learn-muted">{t(`stars.next.${earned}`, { n: String(cleanOf(record)), of: String(CLEAN_FOR_THREE) })}</p>}
      <div className="learn-topic-actions">
        {sheet && (
          <a className="learn-button learn-button-primary" href={routeHash({ kind: 'lesson', id: lesson.id, seed: sheet.seed, given: sheet.given ?? undefined })}>
            {t('topic.continue', { done: String(sheet.done), total: String(sheet.total) })}
          </a>
        )}
        <a className={sheet ? 'learn-button' : 'learn-button learn-button-primary'} href={routeHash({ kind: 'lesson', id: lesson.id })}>
          {count || sheet ? t('topic.again') : t('topic.start')}
        </a>
        <MarkDone lesson={lesson} done={done.has(lesson.family)} />
      </div>
    </section>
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
    <ul className="learn-card-grid">
      {exams.map((exam) => {
        const waiting = examWaitsFor(exam.families, done, worksheets);
        const body = (
          <>
            <span className="learn-card-kind">{t('exams.kind')}</span>
            <span className="learn-card-title">{local(exam.title)}</span>
            <span className="learn-card-note">
              {waiting.length ? t('exams.locked', { families: waiting.join(', ') }) : t('exams.uses', { families: exam.families.join(', ') })}
            </span>
          </>
        );
        return (
          <li key={exam.id}>
            {waiting.length ? (
              <span className="learn-card-locked" aria-disabled="true">
                {body}
              </span>
            ) : (
              <a href={routeHash({ kind: 'exam', id: exam.id })}>{body}</a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
