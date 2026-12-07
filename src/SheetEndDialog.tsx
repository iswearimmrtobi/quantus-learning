import { useEffect, useRef } from 'react';
import { useLearnT, useLocalized, type Localized } from './texts';
import { clock } from './worksheet/protocol';

interface Props {
  title: Localized;
  /** The working time, in seconds. */
  seconds: number;
  /** The stations that count, and how many of them are done. */
  done: number;
  total: number;
  /** The lesson to go on with, or none (every lesson done): then the start page. */
  next: Localized | null;
  onNext(): void;
  onOverview(): void;
  onNew(): void;
  onClose(): void;
}

/** The end of a worksheet: the time it took, then stay, back to the start page, a new task, or on to the next lesson. */
export function SheetEndDialog({ title, seconds, done, total, next, onNext, onOverview, onNew, onClose }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const primary = useRef<HTMLButtonElement>(null);
  useEffect(() => primary.current?.focus(), []);
  const open = total - done;

  return (
    <div className="learn-overlay" role="dialog" aria-modal="true" aria-labelledby="end-title" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="learn-dialog learn-end">
        <h2 id="end-title">{open > 0 ? t('end.title') : t('end.allDone')}</h2>
        <p className="learn-muted">{local(title)}</p>
        <p className="learn-end-time">{t('end.time', { time: clock(seconds) })}</p>
        <p>
          {t('end.stations', { done: String(done), total: String(total) })}
          {open > 0 && (
            <>
              <br />
              {t('end.open', { open: String(open) })}
            </>
          )}
        </p>
        <div className="learn-dialog-actions learn-row">
          <button onClick={onClose}>{t('end.stay')}</button>
          {next && <button onClick={onOverview}>{t('end.overview')}</button>}
          <button onClick={onNew}>{t('end.again')}</button>
          <button ref={primary} className="learn-primary" onClick={onNext}>
            {next ? t('end.next', { title: local(next) }) : t('end.overview')}
          </button>
        </div>
      </div>
    </div>
  );
}
