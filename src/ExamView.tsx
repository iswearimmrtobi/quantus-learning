import { useEffect, useMemo, useRef, useState } from 'react';
import { carriedChanges } from './exam/carried';
import { startDrawing } from './exam/start';
import { circuitOf } from './figures/circuit/figure';
import { useDevice } from './device';
import { examProtocolText, partPoints, type PartPoints } from './exam/points';
import type { Exam } from '@sdk/exam';
import { savedSheet, sheetKey, useProgress } from './progress';
import { resultLink, useLearnerName } from './teacher/learnerResult';
import { encodeResult, resultMode, type ResultMode, type ResultTask } from './teacher/resultCode';
import { fingerprint } from './worksheet/fingerprint';
import { Rich } from './Rich';
import type { Task } from './route';
import { ShareLink } from './ShareLink';
import { SheetControls } from './SheetControls';
import { resetSheets } from './testing';
import { useLearnT, useLocalized } from './texts';
import { layOut, slotsOf, type View } from './worksheet/state';
import { WorksheetView } from './WorksheetView';
import { useSubject } from './subjects';

interface Props {
  exam: Exam;
  /** The exam's id and the seed that drew it: each part's progress is kept under them. */
  examId: string;
  seed: string;
  view: View;
  /** Teacher mode: the level fixed in the shared link, and solving a station or a part. */
  teacher: boolean;
  /** The test tools shown: reset. */
  debug: boolean;
  language: string;
  /** Draws a new exam. */
  onNew(): void;
  /** Switches between practice (the learner's own level) and exam mode (level 4). */
  onExamMode(exam: boolean): void;
  /** The tab opened, by the part's letter, kept in the link. */
  onPart(letter: string): void;
  /** The route that gives this exam again, for the teacher's link; its `book` sets what the parts open of the Formelsammlung. */
  route: Task;
}

/** Where a part of an exam keeps its progress. */
export const partKey = (subject: string, examId: string, seed: string, letter: string) => sheetKey(subject, `exam:${examId}`, seed, letter);

/**
 * An exam task (design/exercise-types.md § E): the header, a tab per part, then the part's
 * worksheet: its own figure and stations, the story with every part's task as on paper folded in
 * its task card, the exam's Protokoll after its stations.
 */
export function ExamView({ exam, examId, seed, view, teacher, debug, language, onNew, onExamMode, onPart, route }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const [tab, setTab] = useState(() => Math.max(0, exam.parts.findIndex((p) => p.letter === route.part)));
  const [sharing, setSharing] = useState(false);
  const part = exam.parts[tab];
  /** Exam mode is the exam level: no hints, no locks, no solution. */
  const examMode = view.level === 4;
  const subject = useSubject();
  const progress = useProgress(subject.id);
  /** Where the learner is in each part, by index. */
  const prints = useMemo(() => exam.parts.map((p) => fingerprint(p.worksheet)), [exam]);
  const states = exam.parts.map((p, k) => savedSheet(progress, partKey(subject.id, examId, seed, p.letter), prints[k]).sheet?.states);
  const device = useDevice();
  /** Each part's stations as shown here. */
  const slots = useMemo(() => exam.parts.map((p) => slotsOf(layOut(p.worksheet, device, view))), [exam, device, view]);
  /** The drawing this part starts with, kept the same object while it stays the same. */
  const startKey = JSON.stringify(startDrawing(exam, tab, states, language));
  const start = useMemo(() => JSON.parse(startKey) as ReturnType<typeof startDrawing>, [startKey]);
  /** In exam mode the part as on paper: without its info cards. */
  const sheet = useMemo(() => {
    if (!examMode) return part.worksheet;
    const figure = circuitOf(part.worksheet);
    return { ...part.worksheet, cards: [], ...(figure ? { figure: { ...figure, frameCards: undefined } } : {}) };
  }, [part, examMode]);
  const points = exam.parts.map((p, k) => partPoints(p.letter, slots[k], states[k], (slot) => (slot.station ? local(slot.station.title) : '')));
  /** The part just finished, whose dialog is open. */
  const [finished, setFinished] = useState<number | null>(null);
  const last = exam.parts.length - 1;
  const goTo = (k: number) => {
    setTab(k);
    onPart(exam.parts[k].letter);
  };
  const toProtocol = () => document.getElementById('exam-protocol-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="learn-worksheet learn-exam">
      <header className="learn-sheet-header">
        <div>
          <h1>{local(exam.title)}</h1>
          <p className="learn-muted">{t('exam.intro')} {t(examMode ? 'exam.exam.note' : 'exam.practice.note')}</p>
        </div>
        <SheetControls onNew={onNew}>
          <div className="learn-segmented" role="group" aria-label={t('exam.mode')}>
            <button aria-pressed={!examMode} onClick={() => onExamMode(false)}>
              {t('exam.practice')}
            </button>
            <button aria-pressed={examMode} onClick={() => onExamMode(true)}>
              {t('exam.exam')}
            </button>
          </div>
          <button onClick={() => setSharing(true)}>{t('share')}</button>
          {debug && (
            <button className="learn-test" onClick={() => resetSheets(exam.parts.map((p) => partKey(subject.id, examId, seed, p.letter)))}>
              Test: reset exam
            </button>
          )}
        </SheetControls>
      </header>
      <nav className="learn-exam-tabs" role="tablist" aria-label={t('exam.parts')}>
        {exam.parts.map((p, k) => (
          <button key={p.letter} role="tab" aria-selected={k === tab} onClick={() => (setTab(k), onPart(p.letter))}>
            {t('exam.part', { letter: p.letter })}
            {examMode && <span className="learn-exam-points">{t('points.short', { earned: String(points[k].earned), max: String(points[k].max) })}</span>}
          </button>
        ))}
      </nav>
      <WorksheetView
        // Each part is a worksheet of its own, with its own progress.
        key={part.letter}
        worksheet={sheet}
        book={route.book}
        variants={[]}
        given={null}
        drawnGiven=""
        onGiven={() => {}}
        view={view}
        teacher={teacher}
        debug={debug}
        language={language}
        onNew={onNew}
        progressKey={partKey(subject.id, examId, seed, part.letter)}
        lesson={`exam:${examId}`}
        seed={seed}
        route={route}
        inExam={{ letter: part.letter, carried: carriedChanges(exam, tab, states), points: examMode, start, onFinished: () => setFinished(tab) }}
        story={
          <details className="learn-exam-story">
            <summary>{t('exam.story')}</summary>
            <p>
              <Rich text={local(exam.scenario)} />
            </p>
            <ol type="a">
              {exam.parts.map((p) => (
                <li key={p.letter} className={p.letter === part.letter ? 'current' : undefined}>
                  <Rich text={local(p.task)} />
                </li>
              ))}
            </ol>
          </details>
        }
        after={
          <>
            {tab < last && (
              <div className="learn-row learn-exam-next">
                <button className="learn-primary" onClick={() => goTo(tab + 1)}>
                  {t('exam.next', { letter: exam.parts[tab + 1].letter })}
                </button>
              </div>
            )}
            <ExamProtocol title={local(exam.title)} parts={points} task={{ kind: 'exam', subject: subject.id, id: examId, seed, level: view.level, fingerprint: prints.join('+') }} mode={resultMode(teacher, debug)} />
          </>
        }
      />
      {finished !== null && (
        <PartEndDialog
          letter={exam.parts[finished].letter}
          next={finished < last ? exam.parts[finished + 1].letter : null}
          points={finished < last ? points[finished] : { earned: points.reduce((sum, p) => sum + p.earned, 0), max: points.reduce((sum, p) => sum + p.max, 0) }}
          showPoints={examMode}
          onStay={() => setFinished(null)}
          onNext={() => {
            setFinished(null);
            if (finished < last) goTo(finished + 1);
            else toProtocol();
          }}
        />
      )}
      {sharing && <ShareLink route={route} level={view.level} teacher={teacher} onClose={() => setSharing(false)} />}
    </div>
  );
}

/**
 * A part of the exam finished: its points (the exam's total after the last part), then stay, or
 * on to the next part; after the last part, to the exam's Protokoll.
 */
function PartEndDialog({ letter, next, points, showPoints, onStay, onNext }: { letter: string; next: string | null; points: { earned: number; max: number }; showPoints: boolean; onStay(): void; onNext(): void }) {
  const t = useLearnT();
  const primary = useRef<HTMLButtonElement>(null);
  useEffect(() => primary.current?.focus(), []);
  return (
    <div className="learn-overlay" role="dialog" aria-modal="true" aria-labelledby="part-end-title" onKeyDown={(e) => e.key === 'Escape' && onStay()}>
      <div className="learn-dialog learn-end">
        <h2 id="part-end-title">{next ? t('exam.end.part', { letter }) : t('exam.end.all')}</h2>
        {showPoints && <p className="learn-end-time">{t(next ? 'exam.end.points' : 'exam.end.total', { earned: String(points.earned), max: String(points.max) })}</p>}
        <div className="learn-dialog-actions learn-row">
          <button onClick={onStay}>{t('end.stay')}</button>
          <button ref={primary} className="learn-primary" onClick={onNext}>
            {next ? t('exam.next', { letter: next }) : t('exam.end.protocol')}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * The exam's Protokoll: the points of each part and the total, copied as text for a teacher, with
 * the exam's link and the result code their results page reads.
 */
function ExamProtocol({ title, parts, task, mode }: { title: string; parts: PartPoints[]; task: ResultTask; mode?: ResultMode }) {
  const t = useLearnT();
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState<string | null>(null);
  const [name, setName] = useLearnerName();
  const total = parts.reduce((sum, part) => sum + part.earned, 0);
  const max = parts.reduce((sum, part) => sum + part.max, 0);
  const copy = () => {
    const code = encodeResult({ task, name, mode, parts: parts.map((part) => ({ letter: part.letter, points: part.rows.map((row) => row.points) })) });
    const text = [...(name.trim() ? [t('protocol.name.line', { name: name.trim() })] : []), examProtocolText(title, parts, t), t('protocol.link', { link: resultLink(task) }), t('protocol.code', { code })].join('\n');
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      },
      () => setFallback(text),
    );
  };
  return (
    <section className="learn-protocol learn-exam-protocol" aria-labelledby="exam-protocol-title">
      <h2 className="learn-part" id="exam-protocol-title">
        {t('exam.protocol')}
      </h2>
      <div className="learn-scroll">
        <table>
          <thead>
            <tr>
              <th>{t('exam.protocol.partHead')}</th>
              <th className="learn-number">{t('exam.protocol.done')}</th>
              <th className="learn-number">{t('exam.protocol.points')}</th>
            </tr>
          </thead>
          <tbody>
            {parts.map((part) => (
              <tr key={part.letter}>
                <td>{t('exam.part', { letter: part.letter })}</td>
                <td className="learn-number">
                  {part.done} / {part.rows.length}
                </td>
                <td className="learn-number">
                  {part.earned} / {part.max}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>{t('exam.protocol.sum')}</th>
              <td />
              <th className="learn-number">
                {total} / {max}
              </th>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="learn-muted">{t('exam.protocol.rule')}</p>
      <div className="learn-row learn-sheet-end">
        <label className="learn-protocol-name">
          {t('protocol.name')}
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="off" spellCheck={false} title={t('protocol.name.hint')} />
        </label>
        <button onClick={copy}>{copied ? t('protocol.copied') : t('protocol.copy')}</button>
      </div>
      {fallback && <pre className="learn-protocol-text">{fallback}</pre>}
    </section>
  );
}
