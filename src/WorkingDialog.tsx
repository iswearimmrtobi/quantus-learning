import { useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Katex } from '@quantus/components/Katex';
import { Modal } from './Modal';
import { Rich } from './Rich';
import { NamesContext, useLearnT, useLocalized } from './texts';
import type { Station } from './worksheet/model';
import { workedOut, type WorkedLine } from './worksheet/worked';

/**
 * "Show working": a station's Lösungsweg over the page, line by line as the engine works it out:
 * the formula, the values put in, the result. Offered once the station is solved or its solution seen.
 */
export function WorkingDialog({ station, language, onClose }: { station: Station; language: string; onClose(): void }) {
  const t = useLearnT();
  const local = useLocalized();
  const names = useContext(NamesContext);
  const title = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [lines, setLines] = useState<WorkedLine[] | null>(null);
  useEffect(() => button.current?.focus(), []);
  useEffect(() => {
    let current = true;
    void workedOut(station.working ?? [], names, language).then((worked) => current && setLines(worked));
    return () => {
      current = false;
    };
  }, [station, names, language]);

  // Over the whole page, not inside the station's card.
  return createPortal(
    <Modal labelledBy={title} className="learn-working-dialog" onClose={onClose}>
      <h2 id={title}>
        {t('worked.title')}: <Rich text={local(station.title)} />
      </h2>
      {!lines && <p className="learn-muted">{t('worked.loading')}</p>}
      {lines && (
        <ol className="learn-working-lines">
          {lines.map((line, index) => (
            <li key={index}>
              {line.note && <h3>{local(line.note)}</h3>}
              {line.error ? (
                <p className="learn-muted">{t('worked.failed', { reason: line.error })}</p>
              ) : (
                <div className="learn-working-steps">
                  {line.steps.map((step, i) => (
                    <div key={i} className={`learn-working-step ${step.kind}`}>
                      {step.explanation && <span className="learn-working-why">{step.explanation}</span>}
                      <Katex latex={step.latex} display />
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      <div className="learn-dialog-actions">
        <button ref={button} type="button" className="learn-primary" onClick={onClose}>
          {t('close')}
        </button>
      </div>
    </Modal>,
    document.body,
  );
}
