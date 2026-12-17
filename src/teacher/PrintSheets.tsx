import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Level } from '../settings';
import type { Subject } from '../subjects';
import { useLearnT } from '../texts';
import type { WorksheetGenerator } from '../worksheet/model';
import { AnswerKeyView } from './AnswerKeyView';
import { CardsHandout } from './CardsHandout';
import { QrCode } from './QrCode';
import type { Drawn } from './task';
import { TaskCard } from './TaskCard';

/** What is printed: the tasks to hand out, the answer keys, or both, the keys after the tasks; or the cards the task links, as a handout. */
export type PrintWhat = 'tasks' | 'key' | 'both' | 'cards';

interface Props {
  /** A task each, with its link; with the group's letter in a class set. */
  sheets: { drawn: Drawn; link: string; group?: string }[];
  lesson?: WorksheetGenerator;
  /** The subject of the tasks, whose book the keys find their topics in. */
  subject?: Subject;
  level: Level;
  what: PrintWhat;
  /** Called once the print dialog has closed. */
  onDone(): void;
}

/**
 * The pages printed from the teacher's page, put in the body apart from the app, which the print
 * stylesheet leaves out while they are there: a page per task with its link and QR code, then
 * the answer keys, each on a page of its own. The dialog opens once every key is worked out.
 */
export function PrintSheets({ sheets, lesson, subject, level, what, onDone }: Props) {
  const t = useLearnT();
  const keys = what === 'key' || what === 'both';
  const handout = what === 'cards';
  const waiting = useRef(keys ? sheets.length : handout ? 1 : 0);
  const started = useRef(false);

  const print = () => {
    if (started.current) return;
    started.current = true;
    // A frame later, so the last key is drawn before the dialog takes the page.
    requestAnimationFrame(() => {
      window.print();
      // Browsers that do not block on print() say when the dialog closes.
      window.setTimeout(onDone, 0);
    });
  };
  const ready = () => {
    waiting.current -= 1;
    if (waiting.current <= 0) print();
  };

  useEffect(() => {
    document.body.classList.add('learn-printing');
    if (!keys && !handout) print();
    return () => document.body.classList.remove('learn-printing');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return createPortal(
    <div className="learn-print">
      {handout && (
        <section className="learn-print-page">
          <CardsHandout drawn={sheets.map((s) => s.drawn)} subject={subject} onReady={ready} />
        </section>
      )}
      {(what === 'tasks' || what === 'both') &&
        sheets.map(({ drawn, link, group }) => (
          <section key={`task-${group ?? ''}`} className="learn-print-page">
            <TaskCard drawn={drawn} lesson={lesson} level={level} group={group} />
            <div className="learn-print-link">
              <QrCode link={link} label={t('teacher.qr')} className="learn-print-qr" />
              <span>{link}</span>
            </div>
          </section>
        ))}
      {keys &&
        sheets.map(({ drawn, group }) => (
          <section key={`key-${group ?? ''}`} className="learn-print-page">
            <AnswerKeyView drawn={drawn} level={level} group={group} onReady={ready} subject={subject} />
          </section>
        ))}
    </div>,
    document.body,
  );
}
