import { useMemo, useRef, useState } from 'react';
import { newSeed } from '@sdk/random';
import { routeHash, teacherLink, type BookMode, type Task, type TeacherTab } from './route';
import type { Aids, Level } from './settings';
import { LevelChoice, useCopy } from './ShareLink';
import { introductionOf, lessonsOf, type Subject } from './subjects';
import { chaptersOf } from './worksheet/chapters';
import { useLearnT, useLocalized } from './texts';
import { AnswerKeyView } from './teacher/AnswerKeyView';
import { PrintSheets, type PrintWhat } from './teacher/PrintSheets';
import { QrCode } from './teacher/QrCode';
import { practice, PRACTICE_ID } from './practice';
import { AidsChoice } from './teacher/AidsChoice';
import { classSeeds, MAX_GROUPS } from './teacher/classSet';
import { drawExam, drawLesson, type Drawn } from './teacher/task';
import { Modal } from './Modal';
import { ResultsPage } from './teacher/ResultsPage';
import { useSavedLinks, type LinkForm } from './teacher/saved';
import { SavedLinks } from './teacher/SavedLinks';
import { TaskCard } from './teacher/TaskCard';

interface Props {
  /** The page shown: the link builder, or the results. */
  tab?: TeacherTab;
  /** The subjects shown, the first chosen at first. */
  subjects: Subject[];
  /** The learner's own level, chosen at first. */
  level: Level;
  /** The test tools are on: a lesson links its seed gallery. */
  debug?: boolean;
}

/** A task the page links: the only one, or a group's of a class set. */
interface Group {
  /** The group's label in a class set, `A`, `B` … */
  group?: string;
  drawn: Drawn;
  link: string;
}

/** A lesson or an exam of the subject, as the task select names it: `lesson:<id>` or `exam:<id>`; `lesson:practice` the "Gemischte Übung". */
type Choice = `${'lesson' | 'exam'}:${string}`;

/** The first task family of `subject`, else its first lesson. */
const firstTask = (subject: Subject | undefined): Choice | '' => {
  const first = subject?.worksheets[0] ?? (subject && lessonsOf(subject)[0]);
  return first ? `lesson:${first.id}` : '';
};

/** "Für Lehrkräfte": a tab to build links (`#/teacher`), a tab for the results sent back (`#/teacher/results`). */
export function TeacherPage({ tab, ...props }: Props) {
  const t = useLearnT();
  return (
    <div className="learn-teacher">
      <h1>{t('teacher.page')}</h1>
      <nav className="learn-teacher-tabs" aria-label={t('teacher.page')}>
        <a href={routeHash({ kind: 'teacher' })} aria-current={tab ? undefined : 'page'}>
          {t('teacher.title')}
        </a>
        <a href={routeHash({ kind: 'teacher', tab: 'results' })} aria-current={tab === 'results' ? 'page' : undefined}>
          {t('results.title')}
        </a>
      </nav>
      {tab === 'results' ? <ResultsPage subjects={props.subjects} /> : <LinkBuilder {...props} />}
    </div>
  );
}

/**
 * "Für Lehrkräfte" (`#/teacher`): a teacher picks subject, lesson or exam, what is given, level
 * and seed, sees the task card it gives, and copies its link or shows its QR code. A class set
 * gives each group a seed of its own from the one seed, so neighbours have different values.
 */
function LinkBuilder({ subjects, level: ownLevel, debug = false }: Omit<Props, 'tab'>) {
  const t = useLearnT();
  const local = useLocalized();
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? '');
  const subject = subjects.find((s) => s.id === subjectId) ?? subjects[0];
  const [choice, setChoice] = useState<Choice | ''>(() => firstTask(subject));
  const [given, setGiven] = useState('');
  const [level, setLevel] = useState<Level>(ownLevel);
  /** The aids the link sets; null: the level's own. */
  const [aids, setAids] = useState<Aids | null>(null);
  /** What the sheet opens of the Formelsammlung; '' all of it. */
  const [book, setBook] = useState<BookMode | ''>('');
  const [seed, setSeed] = useState(newSeed);
  const field = useRef<HTMLInputElement>(null);
  const [copied, copy] = useCopy(field);
  const [showKey, setShowKey] = useState(false);
  const [printWhat, setPrintWhat] = useState<PrintWhat>('both');
  const [printing, setPrinting] = useState(false);
  const [classSet, setClassSet] = useState(false);
  const [count, setCount] = useState(4);
  const [sameGiven, setSameGiven] = useState(true);
  const [groupIndex, setGroupIndex] = useState(0);
  /** The families a "Gemischte Übung" draws from; null: all of the subject's. */
  const [families, setFamilies] = useState<string[] | null>(null);
  const saved = useSavedLinks();
  /** The QR code shown over the whole page, for a projector. */
  const [projecting, setProjecting] = useState(false);
  const [saveName, setSaveName] = useState('');
  /** Copying every link has no field to select if the clipboard refuses: each group's link stays below. */
  const [copiedAll, copyAll] = useCopy(useRef<HTMLInputElement>(null));

  const [kind, id] = choice ? (choice.split(/:(.*)/s, 2) as ['lesson' | 'exam', string]) : [undefined, ''];
  const practising = kind === 'lesson' && id === PRACTICE_ID;
  /** The families of the subject the practice draws from, in their order. */
  const from = useMemo(() => (subject ? subject.worksheets.filter((w) => !families || families.includes(w.family)) : []), [subject, families]);
  const practised = useMemo(() => (practising && from.length ? practice(from) : undefined), [practising, from]);
  const lesson = practising ? practised : kind === 'lesson' && subject ? lessonsOf(subject).find((w) => w.id === id) : undefined;
  const examGenerator = kind === 'exam' && subject ? subject.exams.find((e) => e.id === id) : undefined;
  const cleanSeed = seed.trim();

  /** The variant chosen; without one, the link leaves it to the seed, which draws it first (`sheetOf`). */
  const chosen = lesson?.given.some((v) => v.id === given) ? given : undefined;
  /**
   * The tasks the page links: the one, or a group's each. A class set where the seed draws the
   * variant gives every group the one group A draws, unless the teacher lets each seed draw its own.
   */
  const groups = useMemo((): Group[] => {
    if (!cleanSeed || !subject || !kind || (!lesson && !examGenerator)) return [];
    const seeds = classSet ? classSeeds(cleanSeed, count) : [{ group: undefined, seed: cleanSeed }];
    const fixed = lesson && lesson.given.length >= 2 && classSet && sameGiven && !chosen ? drawLesson(lesson, seeds[0].seed).given : chosen;
    return seeds.map(({ group, seed: own }) => {
      const drawn = lesson ? drawLesson(lesson, own, fixed) : drawExam(examGenerator!, own);
      const route: Task = { kind, subject: subject.id, id, seed: own, given: lesson && !practising ? fixed : undefined, from: practising ? from.map((w) => w.family) : undefined };
      return { group, drawn, link: teacherLink(location.origin + location.pathname, route, level, lesson ? (aids ?? undefined) : undefined, book || undefined) };
    });
  }, [subject, kind, id, lesson, examGenerator, cleanSeed, chosen, classSet, count, sameGiven, level, aids, practising, from, book]);
  const shown = groups[Math.min(groupIndex, groups.length - 1)] as Group | undefined;
  const drawn = shown?.drawn;
  const link = shown?.link ?? '';
  /** Every group's link on a line of its own, `A: …`, for a mail or a course page. */
  const allLinks = groups.map((g) => `${g.group}: ${g.link}`).join('\n');

  const pickSubject = (next: string) => {
    setSubjectId(next);
    setChoice(firstTask(subjects.find((s) => s.id === next)));
    setGiven('');
    setFamilies(null);
  };
  /** The form as it is now, to save with the links. */
  const form = (): LinkForm => ({ subject: subject.id, choice, given, level, aids, seed: cleanSeed, families, classSet: classSet ? { count, sameGiven } : null, book: book || null });
  const saveLinks = () => {
    const name = saveName.trim();
    if (!name || !drawn) return;
    saved.save({ name, saved: Date.now(), title: local(drawn.title), links: classSet ? allLinks : link, form: form() });
    setSaveName('');
  };
  /** A saved form filled in again. */
  const restore = (from: LinkForm) => {
    setSubjectId(from.subject);
    setChoice(from.choice as Choice);
    setGiven(from.given);
    setLevel(from.level);
    setAids(from.aids);
    setBook(from.book ?? '');
    setSeed(from.seed);
    setFamilies(from.families);
    setClassSet(!!from.classSet);
    if (from.classSet) {
      setCount(from.classSet.count);
      setSameGiven(from.classSet.sameGiven);
    }
    setGroupIndex(0);
    window.scrollTo?.({ top: 0 });
  };
  const toggleFamily = (family: string, on: boolean) => {
    const all = subject.worksheets.map((w) => w.family);
    const current = families ?? all;
    setFamilies(all.filter((f) => (f === family ? on : current.includes(f))));
  };
  const pickTask = (next: Choice) => {
    setChoice(next);
    setGiven('');
  };

  return (
    <>
      <p className="learn-muted">{t('teacher.intro')}</p>
      <div className="learn-teacher-grid">
        <form className="learn-teacher-form" onSubmit={(e) => e.preventDefault()}>
          <label>
            {t('teacher.subject')}
            <select value={subject?.id ?? ''} onChange={(e) => pickSubject(e.target.value)} disabled={subjects.length < 2}>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {local(s.title)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('teacher.task')}
            <select value={choice} onChange={(e) => pickTask(e.target.value as Choice)}>
              {subject &&
                [
                  { label: t('introduction'), lessons: introductionOf(subject) },
                  ...chaptersOf(subject.worksheets, subject.milestones).map((c) => ({
                    label: c.milestone ? `${c.milestone.sign} ${local(c.milestone.title)}` : t('lessons'),
                    lessons: c.lessons,
                  })),
                ].map(({ label, lessons }) => (
                  <optgroup key={label} label={label}>
                    {lessons.map((w) => (
                      <option key={w.id} value={`lesson:${w.id}`}>
                        {w.family} {local(w.title)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              {subject && subject.worksheets.length > 0 && (
                <optgroup label={t('practice')}>
                  <option value={`lesson:${PRACTICE_ID}`}>{t('practice')}</option>
                </optgroup>
              )}
              {subject && subject.exams.length > 0 && (
                <optgroup label={t('exams')}>
                  {subject.exams.map((e) => (
                    <option key={e.id} value={`exam:${e.id}`}>
                      {local(e.title)}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          {practising && subject && (
            <fieldset className="learn-teacher-families">
              <legend>{t('teacher.families')}</legend>
              {subject.worksheets.map((w) => (
                <label key={w.family} className="learn-check">
                  <input type="checkbox" checked={from.includes(w)} onChange={(e) => toggleFamily(w.family, e.target.checked)} />
                  {w.family} {local(w.title)}
                </label>
              ))}
              {!from.length && <small className="learn-muted">{t('teacher.families.none')}</small>}
            </fieldset>
          )}
          {/* A lesson with one variant only gives that one: named, not a choice. */}
          {lesson && !practising && lesson.given.length < 2 && (
            <p className="learn-teacher-given">
              {t('given')}
              <span>{lesson.given[0] ? local(lesson.given[0].label) : '–'}</span>
            </p>
          )}
          {lesson && lesson.given.length >= 2 && (
            <label>
              {t('given')}
              <select value={given} onChange={(e) => setGiven(e.target.value)}>
                <option value="">{t('given.random')}</option>
                {lesson.given.map((v) => (
                  <option key={v.id} value={v.id}>
                    {local(v.label)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {subject && (
            <LevelChoice
              subject={subject}
              level={level}
              onLevel={(next) => {
                // As in the settings: a level comes with its own aids.
                setLevel(next);
                setAids(null);
              }}
            />
          )}
          {subject && lesson && <AidsChoice subject={subject} level={level} aids={aids} onAids={setAids} />}
          <label>
            {t('formulas')}
            <select value={book} onChange={(e) => setBook(e.target.value as BookMode | '')}>
              <option value="">{t('teacher.book.open')}</option>
              <option value="cards">{t('teacher.book.cards')}</option>
              <option value="closed">{t('teacher.book.closed')}</option>
            </select>
          </label>
          <label>
            {t('teacher.seed')}
            <span className="learn-row">
              <input value={seed} onChange={(e) => setSeed(e.target.value)} spellCheck={false} autoComplete="off" />
              <button type="button" onClick={() => setSeed(newSeed())}>
                {t('teacher.seed.new')}
              </button>
            </span>
            <small className="learn-muted">{t('teacher.seed.hint')}</small>
          </label>
          <fieldset className="learn-teacher-class">
            <label className="learn-check">
              <input type="checkbox" checked={classSet} onChange={(e) => setClassSet(e.target.checked)} />
              {t('teacher.classSet')}
            </label>
            {classSet && (
              <>
                <label>
                  {t('teacher.classSet.count')}
                  <input type="number" min={2} max={MAX_GROUPS} value={count} onChange={(e) => setCount(Number(e.target.value))} />
                </label>
                {lesson && lesson.given.length >= 2 && !chosen && (
                  <label className="learn-check">
                    <input type="checkbox" checked={sameGiven} onChange={(e) => setSameGiven(e.target.checked)} />
                    {t('teacher.classSet.sameGiven')}
                  </label>
                )}
              </>
            )}
            <small className="learn-muted">{t('teacher.classSet.hint')}</small>
          </fieldset>
          {debug && lesson && !practising && subject && (
            <a className="learn-teacher-gallery" href={routeHash({ kind: 'gallery', subject: subject.id, id: lesson.id })}>
              {t('teacher.gallery')}
            </a>
          )}
        </form>

        <section className="learn-teacher-result" aria-live="polite">
          <h2>{t('teacher.preview')}</h2>
          {classSet && groups.length > 0 && (
            <div className="learn-row learn-teacher-groups" role="group" aria-label={t('teacher.classSet')}>
              {groups.map((g, index) => (
                <button key={g.group} type="button" aria-pressed={g === shown} onClick={() => setGroupIndex(index)}>
                  {g.group}
                </button>
              ))}
              <button type="button" onClick={() => void copyAll(allLinks)}>
                {copiedAll ? t('protocol.copied') : t('teacher.classSet.copyAll')}
              </button>
            </div>
          )}
          {drawn ? <TaskCard drawn={drawn} lesson={lesson} level={level} group={shown?.group} /> : <p className="learn-muted">{t('teacher.noSeed')}</p>}
          {link && (
            <>
              <input ref={field} className="learn-share-link" readOnly value={link} onFocus={(e) => e.target.select()} aria-label={t('share.link')} />
              <div className="learn-row">
                <button className="learn-primary" onClick={() => void copy(link)}>
                  {copied ? t('protocol.copied') : t('share.copy')}
                </button>
                <a href={link} target="_blank" rel="noreferrer">
                  {t('teacher.open')}
                </a>
              </div>
              <button type="button" className="learn-teacher-qr-button" onClick={() => setProjecting(true)} title={t('teacher.qr.big')}>
                <QrCode link={link} label={t('teacher.qr')} />
              </button>
            </>
          )}
          {drawn && (
            <>
              <div className="learn-row learn-teacher-actions">
                <button type="button" aria-expanded={showKey} onClick={() => setShowKey(!showKey)}>
                  {showKey ? t('teacher.key.hide') : t('teacher.key.show')}
                </button>
                <select value={printWhat} onChange={(e) => setPrintWhat(e.target.value as PrintWhat)} aria-label={t('teacher.print.what')}>
                  <option value="both">{t('teacher.print.both')}</option>
                  <option value="tasks">{t('teacher.print.tasks')}</option>
                  <option value="key">{t('teacher.print.key')}</option>
                  <option value="cards">{t('teacher.print.cards')}</option>
                </select>
                <button type="button" onClick={() => setPrinting(true)} disabled={printing}>
                  {t('teacher.print')}
                </button>
              </div>
              <form
                className="learn-row learn-teacher-save"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveLinks();
                }}
              >
                <input value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder={t('teacher.save.name')} aria-label={t('teacher.save.name')} maxLength={80} />
                <button type="submit" disabled={!saveName.trim()}>
                  {t('teacher.save')}
                </button>
              </form>
              {showKey && <AnswerKeyView drawn={drawn} level={level} group={shown?.group} subject={subject} />}
            </>
          )}
        </section>
      </div>
      {projecting && drawn && link && (
        <Modal labelledBy="teacher-qr-title" className="learn-teacher-projector" onClose={() => setProjecting(false)}>
          <h2 id="teacher-qr-title">
            {shown?.group && <span className="learn-teacher-group">{t('teacher.group', { group: shown.group })}</span>}
            {local(drawn.title)}
          </h2>
          <QrCode link={link} label={t('teacher.qr')} className="learn-teacher-qr-big" />
          <p className="learn-teacher-projector-link">{link}</p>
          <div className="learn-dialog-actions">
            <button className="learn-primary" onClick={() => setProjecting(false)}>
              {t('close')}
            </button>
          </div>
        </Modal>
      )}
      <SavedLinks list={saved.list} subjects={subjects.map((x) => x.id)} onLoad={restore} onRemove={saved.remove} />
      {printing && groups.length > 0 && <PrintSheets sheets={groups} lesson={lesson} subject={subject} level={level} what={printWhat} onDone={() => setPrinting(false)} />}
    </>
  );
}
