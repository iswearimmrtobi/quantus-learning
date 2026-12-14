import { useMemo, useRef, useState } from 'react';
import { newSeed } from '@sdk/random';
import { routeHash, teacherLink, type Task } from './route';
import type { Level } from './settings';
import { LevelChoice, useCopy } from './ShareLink';
import { lessonsOf, type Subject } from './subjects';
import { useLearnT, useLocalized } from './texts';
import { AnswerKeyView } from './teacher/AnswerKeyView';
import { PrintSheets, type PrintWhat } from './teacher/PrintSheets';
import { QrCode } from './teacher/QrCode';
import { drawExam, drawLesson } from './teacher/task';
import { TaskCard } from './teacher/TaskCard';

interface Props {
  /** The subjects shown, the first chosen at first. */
  subjects: Subject[];
  /** The learner's own level, chosen at first. */
  level: Level;
  /** The test tools are on: a lesson links its seed gallery. */
  debug?: boolean;
}

/** A lesson or an exam of the subject, as the task select names it: `lesson:<id>` or `exam:<id>`. */
type Choice = `${'lesson' | 'exam'}:${string}`;

/** The first task family of `subject`, else its first lesson. */
const firstTask = (subject: Subject | undefined): Choice | '' => {
  const first = subject?.worksheets[0] ?? (subject && lessonsOf(subject)[0]);
  return first ? `lesson:${first.id}` : '';
};

/**
 * "Für Lehrkräfte" (`#/teacher`): a teacher picks subject, lesson or exam, what is given, level
 * and seed, sees the task card it gives, and copies its link or shows its QR code.
 */
export function TeacherPage({ subjects, level: ownLevel, debug = false }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? '');
  const subject = subjects.find((s) => s.id === subjectId) ?? subjects[0];
  const [choice, setChoice] = useState<Choice | ''>(() => firstTask(subject));
  const [given, setGiven] = useState('');
  const [level, setLevel] = useState<Level>(ownLevel);
  const [seed, setSeed] = useState(newSeed);
  const field = useRef<HTMLInputElement>(null);
  const [copied, copy] = useCopy(field);
  const [showKey, setShowKey] = useState(false);
  const [printWhat, setPrintWhat] = useState<PrintWhat>('both');
  const [printing, setPrinting] = useState(false);

  const [kind, id] = choice ? (choice.split(/:(.*)/s, 2) as ['lesson' | 'exam', string]) : [undefined, ''];
  const lesson = kind === 'lesson' && subject ? lessonsOf(subject).find((w) => w.id === id) : undefined;
  const examGenerator = kind === 'exam' && subject ? subject.exams.find((e) => e.id === id) : undefined;
  const cleanSeed = seed.trim();

  /** The variant chosen; without one, the link leaves it to the seed, which draws it first (`sheetOf`). */
  const chosen = lesson?.given.some((v) => v.id === given) ? given : undefined;
  /** The task the link gives. */
  const drawn = useMemo(() => {
    if (!cleanSeed) return undefined;
    if (lesson) return drawLesson(lesson, cleanSeed, chosen);
    if (examGenerator) return drawExam(examGenerator, cleanSeed);
    return undefined;
  }, [lesson, examGenerator, cleanSeed, chosen]);

  const route: Task | undefined = subject && kind && drawn ? { kind, subject: subject.id, id, seed: cleanSeed, given: chosen } : undefined;
  const link = route ? teacherLink(location.origin + location.pathname, route, level) : '';

  const pickSubject = (next: string) => {
    setSubjectId(next);
    setChoice(firstTask(subjects.find((s) => s.id === next)));
    setGiven('');
  };
  const pickTask = (next: Choice) => {
    setChoice(next);
    setGiven('');
  };

  return (
    <div className="learn-teacher">
      <h1>{t('teacher.title')}</h1>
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
              {subject && (
                <optgroup label={t('lessons')}>
                  {lessonsOf(subject).map((w) => (
                    <option key={w.id} value={`lesson:${w.id}`}>
                      {w.family} {local(w.title)}
                    </option>
                  ))}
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
          {/* A lesson with one variant only gives that one: named, not a choice. */}
          {lesson && lesson.given.length < 2 && (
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
          {subject && <LevelChoice subject={subject} level={level} onLevel={setLevel} />}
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
          {debug && lesson && subject && (
            <a className="learn-teacher-gallery" href={routeHash({ kind: 'gallery', subject: subject.id, id: lesson.id })}>
              {t('teacher.gallery')}
            </a>
          )}
        </form>

        <section className="learn-teacher-result" aria-live="polite">
          <h2>{t('teacher.preview')}</h2>
          {drawn ? <TaskCard drawn={drawn} lesson={lesson} level={level} /> : <p className="learn-muted">{t('teacher.noSeed')}</p>}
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
              <QrCode link={link} label={t('teacher.qr')} />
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
                </select>
                <button type="button" onClick={() => setPrinting(true)} disabled={printing}>
                  {t('teacher.print')}
                </button>
              </div>
              {showKey && <AnswerKeyView drawn={drawn} level={level} />}
            </>
          )}
        </section>
      </div>
      {printing && drawn && link && (
        <PrintSheets sheets={[{ drawn, link }]} lesson={lesson} level={level} what={printWhat} onDone={() => setPrinting(false)} />
      )}
    </div>
  );
}
