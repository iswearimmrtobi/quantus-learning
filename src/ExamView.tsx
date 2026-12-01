import { useState } from 'react';
import { carriedChanges } from './exam/carried';
import type { Exam } from './exam/model';
import { sheetKey, useProgress } from './progress';
import { Rich } from './Rich';
import type { Task } from './route';
import { ShareLink } from './ShareLink';
import { useLearnT, useLocalized } from './texts';
import type { View } from './worksheet/state';
import { WorksheetView } from './WorksheetView';

interface Props {
  exam: Exam;
  /** The exam's id and the seed that drew it: each part's progress is kept under them. */
  examId: string;
  seed: string;
  view: View;
  language: string;
  /** Draws a new exam. */
  onNew(): void;
  /** Switches between practice (the learner's own level) and exam mode (level 4). */
  onExamMode(exam: boolean): void;
  /** The route that gives this exam again, for the teacher's link. */
  route: Task;
}

/** Where a part of an exam keeps its progress. */
export const partKey = (examId: string, seed: string, letter: string) => sheetKey(`exam:${examId}`, seed, letter);

/**
 * An exam task (design/exercise-types.md § E): the header, the story with every part's task as on
 * paper, then a tab per part with its worksheet: its own figure and stations.
 */
export function ExamView({ exam, examId, seed, view, language, onNew, onExamMode, route }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const [tab, setTab] = useState(0);
  const [sharing, setSharing] = useState(false);
  const part = exam.parts[tab];
  /** Exam mode is the exam level: no hints, no locks, no solution. */
  const examMode = view.level === 4;
  const progress = useProgress();
  /** Where the learner is in each part, by index. */
  const states = exam.parts.map((p) => progress.sheets[partKey(examId, seed, p.letter)]?.states);

  return (
    <div className="learn-worksheet learn-exam">
      <header className="learn-sheet-header">
        <div>
          <h1>{local(exam.title)}</h1>
          <p className="learn-muted">{t('exam.intro')} {t(examMode ? 'exam.exam.note' : 'exam.practice.note')}</p>
        </div>
        <div className="learn-controls">
          <div className="learn-segmented" role="group" aria-label={t('exam.mode')}>
            <button aria-pressed={!examMode} onClick={() => onExamMode(false)}>
              {t('exam.practice')}
            </button>
            <button aria-pressed={examMode} onClick={() => onExamMode(true)}>
              {t('exam.exam')}
            </button>
          </div>
          <button className="learn-primary" onClick={onNew}>
            {t('newTask')}
          </button>
          <button onClick={() => setSharing(true)}>{t('share')}</button>
        </div>
      </header>
      <section className="learn-exam-story" aria-label={t('task')}>
        <p>
          <Rich text={local(exam.scenario)} />
        </p>
        <ol type="a">
          {exam.parts.map((p) => (
            <li key={p.letter}>
              <Rich text={local(p.task)} />
            </li>
          ))}
        </ol>
      </section>
      <nav className="learn-exam-tabs" role="tablist" aria-label={t('exam.parts')}>
        {exam.parts.map((p, k) => (
          <button key={p.letter} role="tab" aria-selected={k === tab} onClick={() => setTab(k)}>
            {t('exam.part', { letter: p.letter })}
          </button>
        ))}
      </nav>
      <WorksheetView
        // Each part is a worksheet of its own, with its own progress.
        key={part.letter}
        worksheet={part.worksheet}
        variants={[]}
        given={null}
        drawnGiven=""
        onGiven={() => {}}
        view={view}
        language={language}
        onNew={onNew}
        progressKey={partKey(examId, seed, part.letter)}
        lesson={`exam:${examId}`}
        seed={seed}
        route={route}
        inExam={{ letter: part.letter, carried: carriedChanges(exam, tab, states) }}
      />
      {sharing && <ShareLink route={route} level={view.level} onClose={() => setSharing(false)} />}
    </div>
  );
}
