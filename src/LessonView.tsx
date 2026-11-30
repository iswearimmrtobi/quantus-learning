import { useCallback, useState } from 'react';
import type { Kirchhoff } from '@quantus/api';
import type { EditorElement } from '@quantus/circuit/model';
import type { Frame } from '@quantus/schematic/frames';
import { check, type Verdict } from './check';
import { offeredOn, useDevice } from './device';
import { LearnCircuit } from './LearnCircuit';
import type { Lesson, Task } from './lessons';
import { Rich } from './Rich';
import type { Aids } from './settings';
import { useLearnT, useLocalized } from './texts';

interface Props {
  lesson: Lesson;
  aids: Aids;
  language: string;
}

/** A lesson: its text and tasks on the left, its circuit in the editor on the right. */
export function LessonView({ lesson, aids, language }: Props) {
  const local = useLocalized();
  const device = useDevice();
  const [elements, setElements] = useState<EditorElement[]>(lesson.circuit);
  const [solution, setSolution] = useState<Kirchhoff | null>(null);
  const solved = useCallback((next: Kirchhoff | null) => setSolution(next), []);
  /** The frame last tapped on its label; its info card comes with the worksheet (M3). */
  const [frame, setFrame] = useState<Frame | null>(null);
  const t = useLearnT();

  return (
    <div className="learn-lesson">
      <article className="learn-text">
        <h1>{local(lesson.title)}</h1>
        {lesson.body.map((paragraph, index) => (
          <p key={index}>
            <Rich text={local(paragraph)} />
          </p>
        ))}
        {lesson.tasks.map((task, index) =>
          offeredOn(task.devices, device) ? (
            <TaskCard key={index} number={index + 1} task={task} solution={solution} />
          ) : (
            <Skipped key={index} number={index + 1} />
          ),
        )}
      </article>
      <div className="learn-circuit">
        <LearnCircuit
          elements={elements}
          onChange={setElements}
          aids={aids}
          language={language}
          onSolved={solved}
          frames={lesson.frames}
          onTapFrame={setFrame}
          caption={frame && t('frame.tapped', { label: frame.label })}
        />
      </div>
    </div>
  );
}

/** A task not offered on this device; the next ones go on without it. */
function Skipped({ number }: { number: number }) {
  const t = useLearnT();
  return (
    <section className="learn-task">
      <h2>
        {t('task')} {number}
      </h2>
      <p className="learn-muted">{t('device.notOffered')}</p>
    </section>
  );
}

function TaskCard({ number, task, solution }: { number: number; task: Task; solution: Kirchhoff | null }) {
  const t = useLearnT();
  const local = useLocalized();
  const [answer, setAnswer] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);

  const submit = async () => setVerdict(answer.trim() ? await check(answer, task, solution) : null);

  return (
    <section className="learn-task">
      <h2>
        {t('task')} {number}
      </h2>
      <p>
        <Rich text={local(task.question)} />
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <input
          aria-label={t('answer')}
          placeholder={task.quantity === 'current' ? '66.7mA' : '12V'}
          value={answer}
          onChange={(event) => {
            setAnswer(event.target.value);
            setVerdict(null);
          }}
        />
        <button type="submit">{t('check')}</button>
      </form>
      {verdict && (
        <p className={`learn-verdict ${verdict.kind}`}>
          {verdict.kind === 'unreadable' ? t('check.unreadable', { reason: verdict.reason }) : t(`check.${verdict.kind}`)}
        </p>
      )}
    </section>
  );
}
