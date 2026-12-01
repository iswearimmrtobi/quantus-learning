import { useEffect, useRef, useState } from 'react';
import { teacherLink, type Route } from './route';
import { AIDS_OFF, AIDS_ON, type Aids } from './settings';
import { useLearnT } from './texts';

type Choice = 'now' | 'off' | 'on';

interface Props {
  /** The task as it is: lesson, seed, the variant drawn, the families of a practice. */
  route: Extract<Route, { kind: 'lesson' }>;
  aids: Aids;
  onClose(): void;
}

/** "Link für Lehrkräfte": the task's link with the aids fixed, e.g. all off for a test. */
export function ShareLink({ route, aids, onClose }: Props) {
  const t = useLearnT();
  const [choice, setChoice] = useState<Choice>('off');
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);
  const link = teacherLink(location.origin + location.pathname, route, choice === 'now' ? aids : choice === 'on' ? AIDS_ON : AIDS_OFF);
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
          <legend>{t('share.aids')}</legend>
          {(['off', 'now', 'on'] as const).map((option) => (
            <label key={option} className="learn-check">
              <input type="radio" name="share-aids" checked={choice === option} onChange={() => setChoice(option)} />
              {t(`share.aids.${option}`)}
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
