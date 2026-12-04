import { useEffect, useRef, useState } from 'react';
import { teacherLink, type Task } from './route';
import { LEVELS, type Level } from './settings';
import { levelText, useSubject } from './subjects';
import { useLearnT, useLocalized } from './texts';

interface Props {
  /** The task as it is: lesson or exam, seed, the variant drawn, the families of a practice. */
  route: Task;
  /** The level the learner works on now, chosen at first. */
  level: Level;
  onClose(): void;
}

/** "Link für Lehrkräfte": the task's link with the level fixed, e.g. 4 for a test. */
export function ShareLink({ route, level, onClose }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const subject = useSubject();
  const [choice, setChoice] = useState<Level>(level);
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);
  const link = teacherLink(location.origin + location.pathname, route, choice);
  const copy = () =>
    navigator.clipboard.writeText(link).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      },
      () => field.current?.select(),
    );

  return (
    <div className="learn-overlay" role="dialog" aria-modal="true" aria-labelledby="share-title" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="learn-dialog learn-share">
        <h2 id="share-title">{t('share.title')}</h2>
        <p>{t('share.intro')}</p>
        <fieldset>
          <legend>{t('level')}</legend>
          {LEVELS.map((option) => (
            <label key={option} className="learn-level">
              <input type="radio" name="share-level" checked={choice === option} onChange={() => setChoice(option)} />
              <span>
                {local(levelText(subject, option).name)}
                <small className="learn-muted">{local(levelText(subject, option).meaning)}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <input ref={field} className="learn-share-link" readOnly value={link} onFocus={(e) => e.target.select()} aria-label={t('share.link')} />
        <div className="learn-dialog-actions learn-row">
          <button onClick={onClose}>{t('close')}</button>
          <button className="learn-primary" onClick={() => void copy()}>
            {copied ? t('protocol.copied') : t('share.copy')}
          </button>
        </div>
      </div>
    </div>
  );
}
