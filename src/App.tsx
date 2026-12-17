import { subjectBook } from './book/model';
import { makeExam, sheetOf } from './worksheet/sheet';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@quantus/api';
import { I18nContext, makeTranslate } from '@quantus/i18n';
import { useTheme } from '@quantus/theme';
import { loadEngine } from './engine/tauri-core';
import { newSeed } from '@sdk/random';
import { LessonList } from './LessonList';
import { lessonsOf, shownSubjects, SubjectContext, subjectOf, SubjectsContext, type Subject } from './subjects';
import { startPacks, usePacks } from './packs/store';
import { sheetKey, useProgress } from './progress';
import { familiesDone, nextLesson } from './worksheet/families';
import { practice, PRACTICE_ID } from './practice';
import { routeHash, useRoute } from './route';
import { Help } from './Help';
import { HomePage } from './HomePage';
import { Privacy } from './Privacy';
import { SettingsPanel, type Category } from './SettingsPanel';
import { aidsOf, levelAids, teacherTools, useLearnSettings, type Aids, type Level } from './settings';
import { useLearnT, useLocalized } from './texts';
import { Onboarding } from './Onboarding';
import { Welcome, welcomeSeen } from './Welcome';
import { WorksheetView } from './WorksheetView';
import { ExamView } from './ExamView';
import { SeedGallery } from './SeedGallery';
import { TeacherPage } from './TeacherPage';
import { useTestRevision } from './testing';

export function App() {
  const [settings, setSettings] = useLearnSettings();
  const [ready, setReady] = useState(false);
  /** Whether loading the engine failed, and how often it was tried: a new try loads it again. */
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const i18n = useMemo(() => ({ language: settings.language, t: makeTranslate(settings.language) }), [settings.language]);
  useTheme(settings.theme);
  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  // The engine writes its steps and messages in the chosen language.
  useEffect(() => {
    let current = true;
    void loadEngine()
      .then(() => api.settings())
      .then((engine) => api.saveSettings({ ...engine, language: settings.language }))
      .then(
        () => current && setReady(true),
        (error: unknown) => {
          console.error('The Quantus engine could not be loaded', error);
          if (current) setFailed(true);
        },
      );
    return () => {
      current = false;
    };
  }, [settings.language, attempt]);
  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };

  return (
    <I18nContext.Provider value={i18n}>
      <EngineContext.Provider value={{ failed: failed && !ready, retry }}>
        <Shell ready={ready} settings={settings} onSettings={setSettings} />
      </EngineContext.Provider>
    </I18nContext.Provider>
  );
}

/** Whether the engine failed to load, and how to try again. */
const EngineContext = createContext<{ failed: boolean; retry(): void }>({ failed: false, retry: () => {} });

/** In place of what needs the engine: that it is loading, or that it failed, with a new try. */
function EngineWaiting() {
  const t = useLearnT();
  const { failed, retry } = useContext(EngineContext);
  if (!failed) return <p className="learn-muted learn-loading">{t('loading')}</p>;
  return (
    <div className="learn-loading learn-engine-failed" role="alert">
      <p>{t('engine.failed')}</p>
      <button className="learn-primary" onClick={retry}>
        {t('engine.retry')}
      </button>
    </div>
  );
}

/** What `make` makes, or why it could not: a sheet that cannot be drawn is shown as an error card. */
function tried<T>(make: () => T): { made?: T; error?: string } {
  try {
    return { made: make() };
  } catch (error) {
    console.error(error);
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

/** The error card of a sheet that cannot be drawn: why, with its seed, and a new task to try. */
function DrawFailure({ message, seed, onNew }: { message: string; seed: string; onNew(): void }) {
  const t = useLearnT();
  return (
    <div className="learn-loading learn-engine-failed learn-undrawn" role="alert">
      <p>
        <strong>{t('sheet.undrawn')}</strong>
      </p>
      <p>
        <code>{t('sheet.undrawn.why', { seed, message })}</code>
      </p>
      <button className="learn-primary" onClick={onNew}>
        {t('sheet.undrawn.new')}
      </button>
    </div>
  );
}

/** The mode on, as a pill in the top bar: on a phone only its letter. */
function ModePill({ mode, onClick }: { mode: 'teacher' | 'debug'; onClick(): void }) {
  const t = useLearnT();
  return (
    <button type="button" className={`learn-pill learn-mode learn-mode-${mode}`} title={t('mode.on', { mode: t(`mode.${mode}`) })} onClick={onClick}>
      <span className="learn-mode-long">{t(`mode.${mode}`)}</span>
      <span className="learn-mode-short" aria-hidden="true">
        {t(`mode.${mode}.short`)}
      </span>
    </button>
  );
}

function Shell({ ready, settings, onSettings }: { ready: boolean; settings: ReturnType<typeof useLearnSettings>[0]; onSettings(next: typeof settings): void }) {
  const t = useLearnT();
  const [route, go, replace] = useRoute();
  /** Test tools (debug mode): a reset starts the page afresh. */
  const testRevision = useTestRevision();
  /** The settings open, at the category shown first; false: closed. */
  const [settingsOpen, setSettingsOpen] = useState<Category | false>(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  /** The first visit's notes and questions, until they were closed once. */
  const [onboardingOpen, setOnboardingOpen] = useState(() => !welcomeSeen());
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  /** The subjects of the content packs, once loaded. */
  const packs = usePacks();
  useEffect(() => void startPacks(), []);
  const subjects = useMemo(() => shownSubjects(packs?.subjects ?? [], settings.debug), [packs, settings.debug]);
  /** The subject shown; a lesson or exam of a subject not known shows the start page. */
  const subject = subjectOf(subjects, route.kind === 'teacher' || route.kind === 'home' ? undefined : route.subject);
  const known = route.kind === 'home' || route.kind === 'teacher' || subjects.some((s) => s.id === route.subject);
  /** The lesson or exam the link opens, if it opens one. */
  const task = route.kind === 'lesson' || route.kind === 'exam' ? route : undefined;
  /** The learner's progress in it. */
  const progress = useProgress(subject.id);
  const lessons = useMemo(() => lessonsOf(subject), [subject]);
  const from = route.kind === 'lesson' && route.id === PRACTICE_ID ? route.from?.join(',') : undefined;
  /** The "Gemischte Übung" from the families its link names. */
  const practiced = useMemo(() => {
    const families = from?.split(',') ?? [];
    const drawnFrom = subject.worksheets.filter((w) => families.includes(w.family));
    return drawnFrom.length ? practice(drawnFrom) : undefined;
  }, [from, subject]);
  // An unknown lesson shows the list, as any unknown route does.
  const generator = route.kind !== 'lesson' || !known ? undefined : route.id === PRACTICE_ID ? practiced : lessons.find((w) => w.id === route.id);
  /** The lesson to go on with once this one's sheet is finished. */
  const followingLesson = generator ? nextLesson(generator.id, lessons, progress) : null;
  /** The lesson whose seed gallery is shown: in debug mode only. */
  const galleryLesson = route.kind === 'gallery' && settings.debug && known ? lessons.find((w) => w.id === route.id) : undefined;
  const examGenerator = route.kind === 'exam' && known ? subject.exams.find((e) => e.id === route.id) : undefined;
  const seed = task?.seed;
  // A lesson or exam opened without a seed gets one, so its link gives the same task again; a practice
  // without families draws from the ones done, or the first if none is.
  useEffect(() => {
    if (!task) return;
    if (task.kind === 'lesson' && task.id === PRACTICE_ID && !task.from?.length) {
      const done = [...familiesDone(progress, subject.worksheets)];
      replace({ ...task, seed: task.seed ?? newSeed(), from: done.length ? done : [subject.worksheets[0].family] });
    } else if ((generator || examGenerator) && !task.seed) replace({ ...task, seed: newSeed() });
  }, [generator, examGenerator, task, replace, progress, subject]);
  const chosen = route.kind === 'lesson' && generator?.given.some((v) => v.id === route.given) ? route.given! : null;
  /** The worksheet drawn from the seed, in the variant chosen, or else one drawn from it too. */
  // A lesson of the format 2 is drawn by the engine, so only once it is loaded; one that cannot be drawn is an error card.
  const attempt = useMemo(() => (generator && seed && ready ? tried(() => sheetOf(generator, seed, chosen ?? undefined)) : undefined), [generator, seed, chosen, ready]);
  const drawn = attempt?.made;
  const worksheet = drawn?.worksheet;
  /** The exam drawn from the seed. */
  const examAttempt = useMemo(() => (examGenerator && seed && ready ? tried(() => makeExam(examGenerator, seed)) : undefined), [examGenerator, seed, ready]);
  const exam = examAttempt?.made;
  const undrawn = attempt?.error ?? examAttempt?.error;
  // A link that fixes the level brings its aids, not the learner's own.
  const fixed: { level?: Level; aids?: Aids } = task ?? {};
  // A lesson of the Einführung has its own level; a link that fixes one still wins.
  const own = fixed.level ?? worksheet?.level;
  const level = own ?? settings.level;
  const aids = fixed.aids ?? (own ? levelAids(own) : aidsOf(settings));
  const view = useMemo(() => ({ level, aids }), [level, aids]);

  return (
    // The subject shown names the levels and the aids, in the settings and wherever else.
    <SubjectsContext.Provider value={subjects}>
      <SubjectContext.Provider value={subject}>
        <div className="learn-app">
          <header className="learn-topbar">
            <a className="learn-home" href="#/">
              <img className="learn-logo" src={`${import.meta.env.BASE_URL}icon.svg`} alt="" width="28" height="28" />
              <span>{t('title')}</span>
            </a>
            <span className="learn-pill learn-beta">{t('beta')}</span>
            {/* Debug mode includes teacher mode: one pill says which is on, and opens where it is turned off. */}
            {(settings.debug || settings.teacher) && <ModePill mode={settings.debug ? 'debug' : 'teacher'} onClick={() => setSettingsOpen('advanced')} />}
            {subjects.length > 0 && <SubjectMenu subjects={subjects} current={route.kind === 'home' || route.kind === 'teacher' || !known ? undefined : subject} teacher={teacherTools(settings)} />}
            <span className="learn-spacer" />
            {teacherTools(settings) && (
              <a className="learn-teacher-link" href={routeHash({ kind: 'teacher' })} aria-current={route.kind === 'teacher' ? 'page' : undefined}>
                {t('teacher.page')}
              </a>
            )}
            <button onClick={() => setHelpOpen(true)}>{t('help')}</button>
            <button className="learn-about" onClick={() => setWelcomeOpen(true)}>{t('about')}</button>
            <button onClick={() => setSettingsOpen('general')}>{t('settings')}</button>
          </header>
          <main className="learn-main">
            {!packs ? (
              <p className="learn-muted learn-loading">{t('loading')}</p>
            ) : galleryLesson ? (
              ready ? (
                <SeedGallery key={`${subject.id}/${galleryLesson.id}`} subject={subject} lesson={galleryLesson} language={settings.language} />
              ) : (
                <EngineWaiting />
              )
            ) : route.kind === 'home' || !known ? (
              <HomePage subjects={subjects} game={settings.game} debug={settings.debug} />
            ) : route.kind === 'teacher' ? (
              <TeacherPage tab={route.tab} subjects={subjects} level={settings.level} debug={settings.debug} />
            ) : undrawn && seed && (route.kind === 'lesson' || route.kind === 'exam') ? (
              <DrawFailure message={undrawn} seed={seed} onNew={() => go({ ...route, seed: newSeed() })} />
            ) : route.kind === 'exam' && examGenerator ? (
              exam && ready ? (
                <ExamView
                  key={`${examGenerator.id}|${seed}|${testRevision}`}
                  exam={exam}
                  examId={examGenerator.id}
                  seed={seed!}
                  view={view}
                  teacher={teacherTools(settings)}
                  debug={settings.debug}
                  language={settings.language}
                  onNew={() => go({ ...route, seed: newSeed() })}
                  // Practice is the learner's own level; exam mode the exam level with its aids.
                  onExamMode={(exam) => go({ ...route, level: exam ? 4 : undefined, aids: undefined })}
                  onPart={(letter) => replace({ ...route, part: letter })}
                  route={{ ...route, seed: seed! }}
                />
              ) : (
                <EngineWaiting />
              )
            ) : !generator || route.kind !== 'lesson' ? (
              <LessonList
                subject={subject}
                tab={route.kind === 'lessons' ? route.tab : undefined}
                card={route.kind === 'lessons' ? route.card : undefined}
                game={settings.game}
                free={settings.freeOrder}
                debug={settings.debug}
              />
            ) : worksheet && ready ? (
              <WorksheetView
                // A new seed is a new task: the worksheet starts afresh.
                key={`${sheetKey(subject.id, generator.id, seed!, chosen, route.from)}|${testRevision}`}
                worksheet={worksheet}
                variants={generator.given}
                given={chosen}
                drawnGiven={drawn!.given}
                onGiven={(given) => go({ ...route, given: given ?? undefined })}
                view={view}
                teacher={teacherTools(settings)}
                debug={settings.debug}
                language={settings.language}
                onNew={() => go({ ...route, seed: newSeed() })}
                next={followingLesson?.title ?? null}
                onNext={() => go(followingLesson ? { kind: 'lesson', subject: subject.id, id: followingLesson.id } : { kind: 'lessons', subject: subject.id })}
                onOverview={() => go({ kind: 'lessons', subject: subject.id })}
                progressKey={sheetKey(subject.id, generator.id, seed!, chosen, route.from)}
                lesson={generator.id}
                seed={seed!}
                // Only a variant chosen is named: one named is not drawn from the seed, which gives another sheet.
                route={{ ...route, seed: seed!, given: chosen ?? undefined }}
                book={route.book}
              />
            ) : (
              <EngineWaiting />
            )}
          </main>
          <footer className="learn-footer">
            {t('title')} <span className="learn-muted">{__LEARNING_VERSION__}</span> · {t('footer.powered')}{' '}
            <a href="https://quantus.tobifrosch.dev" target="_blank" rel="noreferrer">
              Quantus
            </a>
            {__QUANTUS_VERSION__ && <span className="learn-muted"> {__QUANTUS_VERSION__}</span>}
            {' · '}
            {t('footer.code')}{' '}
            <a href="https://github.com/iswearimmrtobi/quantus-learning/blob/master/LICENSE" target="_blank" rel="noreferrer">
              MIT
            </a>
            {' · '}
            {t('footer.lessons')}{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
              CC BY 4.0
            </a>
            {' · '}
            <a href={`${import.meta.env.BASE_URL}licenses/THIRD-PARTY-LICENSES.txt`} target="_blank" rel="noreferrer">
              {t('footer.licenses')}
            </a>
            {' · '}
            <button className="learn-link" onClick={() => setPrivacyOpen(true)}>
              {t('footer.privacy')}
            </button>
            {packs?.site?.imprint && (
              <>
                {' · '}
                <a href={packs.site.imprint} target="_blank" rel="noreferrer">
                  {t('footer.imprint')}
                </a>
              </>
            )}
          </footer>
          {welcomeOpen && <Welcome onClose={() => setWelcomeOpen(false)} />}
          {settingsOpen && (
            <SettingsPanel
              initial={settingsOpen}
              settings={settings}
              aidsFixed={fixed.aids !== undefined || fixed.level !== undefined}
              onChange={onSettings}
              onClose={() => setSettingsOpen(false)}
              onOnboarding={() => {
                setSettingsOpen(false);
                setOnboardingOpen(true);
              }}
            />
          )}
          {onboardingOpen && <Onboarding settings={settings} onChange={onSettings} onClose={() => setOnboardingOpen(false)} />}
          {privacyOpen && <Privacy site={packs?.site} onClose={() => setPrivacyOpen(false)} />}
          {helpOpen && (
            <Help
              onClose={() => setHelpOpen(false)}
              onAbout={() => {
                setHelpOpen(false);
                setWelcomeOpen(true);
              }}
            />
          )}
        </div>
      </SubjectContext.Provider>
    </SubjectsContext.Provider>
  );
}

/** "Fächer ▾": the subjects, as links to their pages; closes when one is chosen. */
/** The subjects to go to; in teacher mode also the teachers' page, there on a phone instead of in the top bar. */
export function SubjectMenu({ subjects, current, teacher = false }: { subjects: Subject[]; current?: Subject; teacher?: boolean }) {
  const t = useLearnT();
  const local = useLocalized();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = () => menu.current?.removeAttribute('open');
    window.addEventListener('hashchange', close);
    return () => window.removeEventListener('hashchange', close);
  }, []);
  return (
    <details className="learn-menu" ref={menu}>
      <summary>{t('home.subjects')}</summary>
      <ul>
        {subjects.map((subject) => (
          <li key={subject.id}>
            <a href={routeHash({ kind: 'lessons', subject: subject.id })} aria-current={subject === current ? 'page' : undefined}>
              {local(subject.title)}
            </a>
            {subject === current && ((subject.cards?.length ?? 0) > 0 || subjectBook(subject)) && (
              <a className="learn-menu-sub" href={routeHash({ kind: 'lessons', subject: subject.id, tab: 'formulas' })}>
                {t('formulas')}
              </a>
            )}
          </li>
        ))}
        {teacher && (
          <li className="learn-menu-teacher">
            <a href={routeHash({ kind: 'teacher' })}>{t('teacher.page')}</a>
          </li>
        )}
      </ul>
    </details>
  );
}
