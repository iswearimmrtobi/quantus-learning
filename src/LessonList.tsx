import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ExamGenerator } from '@sdk/exam';
import { badges, CLEAN_FOR_THREE, levelOf, points, stars, type Badge } from './game';
import { cleanOf, finished, loadProgress, markLesson, saveProgress, useProgress, type Progress, type SheetProgress } from './progress';
import { Formulary } from './Formulary';
import { subjectBook } from './book/model';
import { routeHash, type StartTab } from './route';
import { introductionOf, lessonsOf, SubjectContext, useSubject, type Subject } from './subjects';
import { useLearnT, useLocalized } from './texts';
import { examWaitsFor, familiesDone, waitsFor } from './worksheet/families';
import type { WorksheetGenerator } from './worksheet/model';
import { chaptersOf, openChapter } from './worksheet/chapters';
import { learningPath, type Step } from './worksheet/path';
import { PackProblems } from './packs/PackProblems';
import { PRACTICE_ID } from './practice';
import { WORLD_STYLES, type WorldStyle } from './world/scene';
import { sceneOf } from './world/bake';
import { MapLab } from './world/MapLab';
import { ExamCard } from './world/ExamCard';
import { WorldMap } from './world/WorldMap';
import { WorldPager } from './world/WorldPager';
import { pageOfExam, pageOfFamily, pagesOf } from './world/pages';

/**
 * The start page of a subject: in game mode its world map; without, the list of its topics.
 * `tab` may open its Formelsammlung instead, in debug mode the Map lab.
 */
export function LessonList({
  subject,
  game,
  tab,
  card,
  free = true,
  debug = false,
}: {
  subject: Subject;
  game: boolean;
  tab?: StartTab;
  /** The card the Formelsammlung scrolls to. */
  card?: string;
  /** Whether a topic may be started before those it builds on are done. */
  free?: boolean;
  debug?: boolean;
}) {
  const page =
    tab === 'formulas' ? (
      <Formulary key={subject.id} subject={subject} card={card} />
    ) : tab === 'map-lab' && debug ? (
      <MapLab subject={subject} />
    ) : game ? (
      <MapPage key={subject.id} subject={subject} debug={debug} free={free} />
    ) : (
      <SubjectPage key={subject.id} subject={subject} free={free} debug={debug} />
    );
  return <SubjectContext.Provider value={subject}>{page}</SubjectContext.Provider>;
}

/** Whether `query` matches, followed as the window changes. */
function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (changed) => {
      const list = matchMedia(query);
      list.addEventListener('change', changed);
      return () => list.removeEventListener('change', changed);
    },
    () => matchMedia(query).matches,
  );
}

/**
 * A subject's start page as a world: the map fills the page under the tabs, the path and the
 * progress float over it, and a topic chosen opens its card beside its marker (narrow, as a sheet
 * at the bottom). The world is drawn from a seed of the subject's lessons in its style.
 */
function MapPage({ subject, debug, free }: { subject: Subject; debug: boolean; free: boolean }) {
  const t = useLearnT();
  const local = useLocalized();
  const progress = useProgress(subject.id);
  const { worksheets, exams } = subject;
  const introduction = introductionOf(subject);
  const done = familiesDone(progress, worksheets);
  const steps = learningPath(progress, done.size ? worksheets : [...introduction, ...worksheets], subject.buildsOn);
  const stateOf = (family: string): TopicState => (done.has(family) ? 'done' : waitsFor(family, done, worksheets, subject.buildsOn).length ? 'waiting' : 'open');
  const next = steps.find((s) => s.kind !== 'repeat')?.lesson;
  const player = worksheets.find((w) => w.id === next)?.family ?? worksheets.find((w) => stateOf(w.family) === 'open')?.family;
  // The map in pages of a few milestones: at first the one the learner goes on in.
  const pages = useMemo(() => pagesOf(subject), [subject]);
  const [page, setPage] = useState(() => pageOfFamily(pages, player));
  const onPage = pages.length > 1 ? new Set(pages[page].families) : null;
  const shown = onPage ? worksheets.filter((w) => onPage.has(w.family)) : worksheets;
  const shownExams = onPage ? exams.filter((e) => pageOfExam(pages, subject, e.families) === page) : exams;
  const [style, setStyle] = useState<WorldStyle>(subject.world);
  const scene = useMemo(() => sceneOf(subject, style, page), [style, subject, page]);
  const [chosen, setChosen] = useState<string>();
  const [chosenExam, setChosenExam] = useState<string>();
  const turnTo = (to: number) => (setPage(to), setChosen(undefined), setChosenExam(undefined));
  // A topic of another page (from an exam's card) turns to its page.
  const chooseTopic = (family: string | undefined) => {
    if (family && onPage && !onPage.has(family)) setPage(pageOfFamily(pages, family));
    setChosen(family);
    if (family) setChosenExam(undefined);
  };
  const chooseExam = (id: string | undefined) => (setChosenExam(id), id && setChosen(undefined));
  const narrow = useMedia('(max-width: 720px)');
  // On a phone the panel would hide the map: folded at first.
  const [hud, setHud] = useState(() => !narrow);
  const chosenLesson = worksheets.find((w) => w.family === chosen);
  const card = chosenLesson && (
    <TopicCard
      lesson={chosenLesson}
      state={stateOf(chosenLesson.family)}
      progress={progress}
      done={done}
      worksheets={worksheets}
      free={free}
      onClose={() => setChosen(undefined)}
    />
  );
  const exam = exams.find((e) => e.id === chosenExam);
  const examCard = exam && (
    <ExamCard
      title={local(exam.title)}
      topics={worksheets.filter((w) => exam.families.includes(w.family)).map((w) => ({ family: w.family, title: local(w.title), done: done.has(w.family) }))}
      href={routeHash({ kind: 'exam', subject: subject.id, id: exam.id })}
      onChooseTopic={chooseTopic}
      onClose={() => setChosenExam(undefined)}
    />
  );
  const sheet = card || examCard;
  return (
    <nav className="learn-start learn-start-world" aria-label={t('lessons')}>
      <h1 className="learn-sr-only">{local(subject.title)}</h1>
      <PackProblems debug={debug} />
      <div className="learn-world-stage">
        <WorldMap
          // Each page its own map, the token's last stand kept apart.
          key={page}
          subject={page ? `${subject.id}#${page + 1}` : subject.id}
          scene={scene}
          places={shown.map((w) => ({ family: w.family, title: local(w.title), state: stateOf(w.family), stars: stars(progress.lessons[w.id]) }))}
          castles={shownExams.map((e) => ({ id: e.id, title: local(e.title), waiting: examWaitsFor(e.families, done, worksheets) }))}
          chosen={chosen}
          onChoose={chooseTopic}
          chosenExam={chosenExam}
          onChooseExam={chooseExam}
          examCard={narrow ? undefined : examCard}
          player={player && onPage && !onPage.has(player) ? undefined : player}
          game
          card={narrow ? undefined : card}
          inset={hud && !narrow ? 340 : 0}
          groupTitle={(group) => {
            const milestone = subject.milestones.find((m) => m.id === group);
            return milestone ? `${milestone.sign} ${local(milestone.title)}` : group;
          }}
        />
        <WorldPager pages={pages} page={page} onPage={turnTo} inset={hud && !narrow ? 340 : 0} />
        <aside className={hud ? 'learn-world-hud' : 'learn-world-hud learn-is-folded'}>
          <button type="button" className="learn-world-hud-toggle" aria-expanded={hud} onClick={() => setHud(!hud)} title={t(hud ? 'map.hud.hide' : 'map.hud.show')}>
            <span aria-hidden="true">{hud ? '›' : '‹'}</span>
            <span className="learn-sr-only">{t(hud ? 'map.hud.hide' : 'map.hud.show')}</span>
          </button>
          {hud && (
            <div className="learn-world-hud-body">
              <Introduction subject={subject} compact />
              <FormularyLink subject={subject} />
              <Path steps={steps} practice={done.size ? worksheets.filter((w) => done.has(w.family)).map((w) => w.family) : []} />
              <ProgressPanel progress={progress} subject={subject} done={done.size} game />
            </div>
          )}
        </aside>
        {narrow && sheet && <div className="learn-world-sheet">{sheet}</div>}
        {debug && (
          <div className="learn-world-debug">
            <label>
              {t('map.style')}{' '}
              <select value={style} onChange={(e) => setStyle(e.target.value as WorldStyle)}>
                {WORLD_STYLES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>{' '}
            <MapLabLink subject={subject} />
          </div>
        )}
      </div>
    </nav>
  );
}

/**
 * A subject's start page without the game parts, in two columns: what to learn (the families as a
 * list of cards, and the exams) and beside it where to go on and the learner's progress. Narrow,
 * one column: the path and the progress first.
 */
function SubjectPage({ subject, free, debug }: { subject: Subject; free: boolean; debug: boolean }) {
  const t = useLearnT();
  const local = useLocalized();
  const progress = useProgress(subject.id);
  const { worksheets, exams } = subject;
  const introduction = introductionOf(subject);
  const done = familiesDone(progress, worksheets);
  // While no family is done, the path goes through the Einführung first.
  const steps = learningPath(progress, done.size ? worksheets : [...introduction, ...worksheets], subject.buildsOn);
  const stateOf = (family: string): TopicState => (done.has(family) ? 'done' : waitsFor(family, done, worksheets, subject.buildsOn).length ? 'waiting' : 'open');
  return (
    <nav className="learn-start" aria-label={t('lessons')}>
      <PackProblems debug={debug} />
      <div className="learn-start-grid">
        <div className="learn-start-main">
          <header className="learn-start-lead">
            <h1>{local(subject.title)}</h1>
            <p>{local(subject.intro)}</p>
            <FormularyLink subject={subject} />
            {debug && (
              <p className="learn-muted">
                <MapLabLink subject={subject} />
              </p>
            )}
          </header>
          <Introduction subject={subject} />
          <section className="learn-start-section learn-start-topics">
            <h2>{t('lessons.topics')}</h2>
            <p className="learn-muted">{t(free ? 'topics.intro' : 'topics.intro.locked')}</p>
            <Chapters worksheets={worksheets} progress={progress} done={done} free={free} stateOf={stateOf} steps={steps} />
          </section>
          {exams.length > 0 && (
            <section className="learn-start-section learn-start-exams">
              <h2>{t('exams')}</h2>
              <p className="learn-muted">{t('exams.intro')}</p>
              <ExamLinks exams={exams} worksheets={worksheets} done={done} />
            </section>
          )}
        </div>
        <aside className="learn-start-side">
          <Path steps={steps} practice={done.size ? worksheets.filter((w) => done.has(w.family)).map((w) => w.family) : []} />
          <ProgressPanel progress={progress} subject={subject} done={done.size} game={false} />
        </aside>
      </div>
    </nav>
  );
}

/**
 * The subject's Einführung, at the top of its page: open, its lessons as cards, while it is not
 * finished; folded to one line once it is. `compact` (the map's side panel) lists the lessons as
 * links instead of cards.
 */
function Introduction({ subject, compact = false }: { subject: Subject; compact?: boolean }) {
  const t = useLearnT();
  const local = useLocalized();
  const progress = useProgress(subject.id);
  const introduction = introductionOf(subject);
  const done = familiesDone(progress, introduction);
  const complete = done.size === introduction.length;
  const [open, setOpen] = useState(!complete);
  if (!introduction.length) return null;
  const count = t('introduction.count', { done: String(done.size), total: String(introduction.length) });
  const tick = (lesson: WorksheetGenerator) =>
    done.has(lesson.family) && (
      <span className="learn-tick" aria-label={t('topic.done')}>
        {' '}
        ✓
      </span>
    );
  const href = (lesson: WorksheetGenerator) => routeHash({ kind: 'lesson', subject: subject.id, id: lesson.id });
  return (
    <details
      className={compact ? 'learn-introduction learn-is-compact' : 'learn-introduction'}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        <span className="learn-introduction-title">
          {t('introduction')}
          {complete && ' ✓'}
        </span>
        <span className="learn-muted">{count}</span>
      </summary>
      {!compact && <p className="learn-muted">{t('introduction.intro')}</p>}
      <span className="learn-bar" role="progressbar" aria-valuemin={0} aria-valuemax={introduction.length} aria-valuenow={done.size} aria-label={count}>
        <span style={{ width: `${(100 * done.size) / introduction.length}%` }} />
      </span>
      {compact ? (
        <ul className="learn-introduction-list">
          {introduction.map((lesson) => (
            <li key={lesson.id}>
              <a href={href(lesson)} className={done.has(lesson.family) ? 'learn-is-done' : undefined}>
                <span className="learn-family">{lesson.family}</span> {local(lesson.title)}
                {tick(lesson)}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="learn-card-grid">
          {introduction.map((lesson) => (
            <li key={lesson.id}>
              <a href={href(lesson)} className={done.has(lesson.family) ? 'learn-card learn-is-done' : 'learn-card'}>
                <span className="learn-label">
                  {lesson.family}
                  {tick(lesson)}
                </span>
                <span className="learn-card-title">{local(lesson.title)}</span>
                <span className="learn-card-note">{local(lesson.summary)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

/** The way to the subject's Formelsammlung, if it has cards or a book. */
export function FormularyLink({ subject }: { subject: Subject }) {
  const t = useLearnT();
  if (!subject.cards?.length && !subjectBook(subject)) return null;
  return (
    <a className="learn-formulary-link" href={routeHash({ kind: 'lessons', subject: subject.id, tab: 'formulas' })}>
      <span aria-hidden="true">∑</span> {t('formulas')}
    </a>
  );
}

/** The way to the Map lab (debug mode): a world of made-up topics, for trying the map generator. */
function MapLabLink({ subject }: { subject: Subject }) {
  const t = useLearnT();
  return <a href={routeHash({ kind: 'lessons', subject: subject.id, tab: 'map-lab' })}>{t('maplab')}</a>;
}

/** A bar of how much is done, with its line above it: what is counted on the left, how far on the right. */
export function Bar({ done, total, label, value, tone }: { done: number; total: number; label: string; value?: string; tone?: 'amber' }) {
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
  const all = badges({ progress, introduction: introductionOf(subject), worksheets: subject.worksheets, milestones: subject.milestones });
  const name = (badge: Badge) => ('title' in badge ? local(badge.title) : t(`badge.${badge.id}`));
  const how = (badge: Badge) => ('how' in badge ? local(badge.how) : t(`badge.${badge.id}.how`));
  return (
    <section className="learn-panel learn-progress-panel" aria-label={t('start.progress')}>
      <h2 className="learn-label">{t('start.progress')}</h2>
      <Bar done={done} total={total} label={t('lessons.topics')} value={`${done} / ${total}`} />
      {game && (
        <>
          <div className="learn-game-level">
            <Bar done={earned - from} total={to - from} tone="amber" label={t('game.level', { n: String(level) })} value={t('game.pointsOf', { points: String(earned), to: String(to) })} />
            <span className="learn-muted learn-game-level-next">{t('game.toNext', { left: String(to - earned), next: String(level + 1) })}</span>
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
      <button type="button" className="learn-plain learn-stat-line learn-badges-toggle" aria-expanded={open} onClick={toggle}>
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
  const subject = useSubject();
  const t = useLearnT();
  const local = useLocalized();
  if (!steps.length && !practice.length) return null;
  const lesson = (id: string) => lessonsOf(subject).find((w) => w.id === id)!;
  const link = (step: Step) =>
    routeHash(step.kind === 'continue' ? { kind: 'lesson', subject: subject.id, id: step.lesson, seed: step.seed, given: step.given ?? undefined } : { kind: 'lesson', subject: subject.id, id: step.lesson });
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
      <h2 className="learn-label">{t('path')}</h2>
      <ul className="learn-path-list">
        {steps.map((step, i) => (
          <li key={`${step.kind}:${step.lesson}`}>
            <a href={link(step)} className={i === 0 ? 'learn-card learn-is-current' : 'learn-card'}>
              <span className="learn-label">{t(`path.${step.kind}`)}</span>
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
            <a href={routeHash({ kind: 'lesson', subject: subject.id, id: PRACTICE_ID, from: practice })} className="learn-card">
              <span className="learn-label">{t('path.practice')}</span>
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

/**
 * The families as a list of cards, as the Einführung shows its lessons: each a link to its
 * worksheet (the one left unfinished, if any); one that waits for others, unless
 * the order is free, shown locked.
 */
/**
 * The subject's families in chapters, one per milestone (`chaptersOf`): only the one the learner
 * works in is open, a finished one folds to its line with a ✓. A subject whose milestones cover no
 * family lists them as one grid.
 */
function Chapters({
  worksheets,
  progress,
  done,
  free,
  stateOf,
  steps,
}: {
  worksheets: WorksheetGenerator[];
  progress: Progress;
  done: Set<string>;
  free: boolean;
  stateOf(family: string): TopicState;
  steps: Step[];
}) {
  const subject = useSubject();
  const t = useLearnT();
  const local = useLocalized();
  const chapters = chaptersOf(worksheets, subject.milestones);
  const current = openChapter(chapters, done, steps);
  const list = (lessons: WorksheetGenerator[]) => (
    <TopicList lessons={lessons} worksheets={worksheets} progress={progress} done={done} free={free} stateOf={stateOf} />
  );
  if (chapters.length === 1 && !chapters[0].milestone) return list(worksheets);
  return (
    <div className="learn-chapters">
      {chapters.map((chapter, at) => {
        const finished = chapter.lessons.filter((l) => done.has(l.family)).length;
        const total = chapter.lessons.length;
        const count = t('chapter.count', { done: String(finished), total: String(total) });
        return (
          <details key={chapter.milestone?.id ?? `other-${at}`} className="learn-introduction learn-chapter" open={at === current || undefined}>
            <summary>
              <span className="learn-introduction-title">
                {chapter.milestone ? `${chapter.milestone.sign} ${local(chapter.milestone.title)}` : t('chapter.other')}
                {finished === total && ' ✓'}
              </span>
              <span className="learn-muted">{count}</span>
            </summary>
            <span className="learn-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={finished} aria-label={count}>
              <span style={{ width: `${(100 * finished) / total}%` }} />
            </span>
            {list(chapter.lessons)}
          </details>
        );
      })}
    </div>
  );
}

/** The cards of `lessons`, some of the subject's `worksheets`. */
function TopicList({
  lessons,
  worksheets,
  progress,
  done,
  free,
  stateOf,
}: {
  lessons: WorksheetGenerator[];
  worksheets: WorksheetGenerator[];
  progress: Progress;
  done: Set<string>;
  free: boolean;
  stateOf(family: string): TopicState;
}) {
  const subject = useSubject();
  const t = useLearnT();
  const local = useLocalized();
  return (
    <ul className="learn-card-grid learn-topic-list">
      {lessons.map((lesson) => {
        const state = stateOf(lesson.family);
        const waiting = waitsFor(lesson.family, done, worksheets, subject.buildsOn);
        const locked = !free && waiting.length > 0;
        const sheet = unfinished(progress, lesson.id);
        const body = (
          <>
            <span className="learn-label learn-map-code">
              <span>
                {lesson.family}
                {state === 'done' && (
                  <span className="learn-tick" aria-label={t('topic.done')}>
                    {' '}
                    ✓
                  </span>
                )}
              </span>
            </span>
            <span className="learn-card-title">{local(lesson.title)}</span>
            <span className="learn-card-note">{local(lesson.summary)}</span>
            {locked && <span className="learn-card-note learn-topic-lock">🔒 {waiting.join(', ')}</span>}
            {sheet && !locked && (
              <span className="learn-bar" aria-label={t('topic.continue', { done: String(sheet.done), total: String(sheet.total) })}>
                <span style={{ width: `${sheet.total ? (100 * sheet.done) / sheet.total : 0}%` }} />
              </span>
            )}
          </>
        );
        const link = sheet ? routeHash({ kind: 'lesson', subject: subject.id, id: lesson.id, seed: sheet.seed, given: sheet.given ?? undefined }) : routeHash({ kind: 'lesson', subject: subject.id, id: lesson.id });
        return (
          <li key={lesson.id}>
            {locked ? (
              <span className="learn-card learn-is-waiting" aria-disabled="true" title={t('topic.waits.locked', { families: waiting.join(', ') })}>
                {body}
              </span>
            ) : (
              <a href={link} className={state === 'done' ? 'learn-card learn-is-done' : 'learn-card'}>
                {body}
              </a>
            )}
          </li>
        );
      })}
    </ul>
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

/** The family chosen on the world map: what it teaches, what it builds on, how far the learner got, Start. */
function TopicCard({
  lesson,
  state,
  progress,
  done,
  worksheets,
  free,
  onClose,
}: {
  /** Whether it may be started before those it builds on are done. */
  free: boolean;
  onClose?(): void;
  lesson: WorksheetGenerator;
  state: TopicState;
  progress: Progress;
  done: Set<string>;
  worksheets: WorksheetGenerator[];
}) {
  const subject = useSubject();
  const t = useLearnT();
  const local = useLocalized();
  const waiting = waitsFor(lesson.family, done, worksheets, subject.buildsOn);
  const record = progress.lessons[lesson.id];
  const sheet = unfinished(progress, lesson.id);
  const count = record?.finished ?? 0;
  const earned = stars(record);
  const locked = !free && waiting.length > 0;
  return (
    <section className={`learn-panel learn-topic learn-is-${state}`} aria-live="polite">
      <div className="learn-topic-meta">
        <span className="learn-label">{lesson.family}</span>
        <span className={`learn-pill learn-topic-state learn-is-${state}`}>{t(`topic.${state}`)}</span>
        <Stars n={earned} />
        {onClose && (
          <button type="button" className="learn-plain learn-topic-close" onClick={onClose} aria-label={t('close')} title={t('close')}>
            ×
          </button>
        )}
      </div>
      <h3>{local(lesson.title)}</h3>
      <p>{local(lesson.summary)}</p>
      {waiting.length > 0 && <p className="learn-muted">{t(locked ? 'topic.waits.locked' : 'topic.waits', { families: waiting.join(', ') })}</p>}
      {count > 0 && <p className="learn-muted">{count === 1 ? t('topic.finished.one') : t('topic.finished', { n: String(count) })}</p>}
      <p className="learn-muted">{t(`stars.next.${earned}`, { n: String(cleanOf(record)), of: String(CLEAN_FOR_THREE) })}</p>
      <div className="learn-topic-actions">
        {sheet && !locked && (
          <a className="learn-button learn-button-primary" href={routeHash({ kind: 'lesson', subject: subject.id, id: lesson.id, seed: sheet.seed, given: sheet.given ?? undefined })}>
            {t('topic.continue', { done: String(sheet.done), total: String(sheet.total) })}
          </a>
        )}
        {!locked && (
          <a className={sheet ? 'learn-button' : 'learn-button learn-button-primary'} href={routeHash({ kind: 'lesson', subject: subject.id, id: lesson.id })}>
            {count || sheet ? t('topic.again') : t('topic.start')}
          </a>
        )}
        <MarkDone lesson={lesson} done={done.has(lesson.family)} />
      </div>
    </section>
  );
}

/** Marks a lesson done or not done by hand: to skip what the learner knows, or to take it up again. */
function MarkDone({ lesson, done }: { lesson: WorksheetGenerator; done: boolean }) {
  const t = useLearnT();
  const local = useLocalized();
  const subject = useSubject();
  const label = t(done ? 'lessons.unmark' : 'lessons.mark', { title: local(lesson.title) });
  return (
    <button
      type="button"
      className={done ? 'learn-plain learn-mark learn-is-done' : 'learn-plain learn-mark'}
      aria-pressed={done}
      aria-label={label}
      title={label}
      onClick={() => saveProgress(markLesson(loadProgress(), subject.id, lesson.id, !done))}
    >
      {done ? t('lessons.done') : t('lessons.notDone')}
    </button>
  );
}

/** The exams: a link each once the families it uses are done; until then their names, and what is missing. */
function ExamLinks({ exams, worksheets, done }: { exams: ExamGenerator[]; worksheets: WorksheetGenerator[]; done: Set<string> }) {
  const subject = useSubject();
  const t = useLearnT();
  const local = useLocalized();
  return (
    <ul className="learn-card-grid">
      {exams.map((exam) => {
        const waiting = examWaitsFor(exam.families, done, worksheets);
        const body = (
          <>
            <span className="learn-label">{t('exams.kind')}</span>
            <span className="learn-card-title">{local(exam.title)}</span>
            <span className="learn-card-note">
              {waiting.length ? t('exams.locked', { families: waiting.join(', ') }) : t('exams.uses', { families: exam.families.join(', ') })}
            </span>
          </>
        );
        return (
          <li key={exam.id}>
            {waiting.length ? (
              <span className="learn-card learn-is-waiting" aria-disabled="true">
                {body}
              </span>
            ) : (
              <a href={routeHash({ kind: 'exam', subject: subject.id, id: exam.id })} className="learn-card">
                {body}
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
