import { CircuitPicture } from '@quantus/circuit/picture';
import { PRACTICE_ID } from '../practice';
import { Rich } from '../Rich';
import type { Level } from '../settings';
import { useLearnT, useLocalized } from '../texts';
import type { WorksheetGenerator } from '../worksheet/model';
import { lessonParts, startFigure, type Drawn, type Figure } from './task';

interface Props {
  drawn: Drawn;
  /** The lesson it is drawn from, naming its variants; none for an exam. */
  lesson?: WorksheetGenerator;
  level: Level;
  /** The group of a class set, `A`, `B` …: in its heading. */
  group?: string;
}

/** A task as its link gives it: the title, the variant, the scenario, the sub-tasks and the circuit as the sheet starts. */
export function TaskCard({ drawn, lesson, level, group }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const sheet = drawn.sheets[0].worksheet;
  const parts = lesson ? lessonParts(sheet) : drawn.sheets.map((s) => ({ letter: s.letter!, task: s.task! }));
  // A "Gemischte Übung" has no variant to name: its sheet comes from a lesson the seed picks.
  const variant = lesson && lesson.id !== PRACTICE_ID && drawn.given ? lesson.given.find((v) => v.id === drawn.given) : undefined;
  return (
    <div className="learn-teacher-preview">
      <h3>
        {group && <span className="learn-teacher-group">{t('teacher.group', { group })}</span>}
        {local(drawn.title)}
      </h3>
      {variant && (
        <p className="learn-muted">
          {t('given')}: {local(variant.label)}
        </p>
      )}
      <p>
        <Rich text={local(drawn.scenario)} />
      </p>
      {lesson && <FigureView figure={startFigure(sheet, level)} alt={local(drawn.title)} />}
      <ol className="learn-teacher-parts">
        {parts.map((part, index) => (
          <li key={part.letter}>
            <b>{part.letter})</b> <Rich text={local(part.task)} />
            {!lesson && <FigureView figure={startFigure(drawn.sheets[index].worksheet, level)} alt={`${part.letter})`} />}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** A circuit as a picture, black on white, its frames labelled in the language set; nothing without one. */
export function FigureView({ figure, alt }: { figure: Figure | null; alt: string }) {
  const local = useLocalized();
  if (!figure) return null;
  const frames = figure.frames.map((frame) => ({ ...frame, label: local(frame.label) }));
  return <CircuitPicture className="learn-teacher-figure" elements={figure.elements} frames={frames} theme="export" alt={alt} />;
}
