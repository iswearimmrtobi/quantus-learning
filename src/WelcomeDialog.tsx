import { useEffect, useRef } from 'react';
import { Rich } from './Rich';
import { useLearnT, useLocalized, type Localized } from './texts';

/**
 * The Einführung's word before the sheet: what the lesson teaches and, where it has one, a word
 * on how to work (Erste Schritte: the orange frames and their texts, with one drawn as an
 * example). Closing it lets the spotlights come up.
 */
export function WelcomeDialog({ title, learn, text, onClose }: { title: Localized; learn?: Localized[]; text?: Localized; onClose(): void }) {
  const t = useLearnT();
  const local = useLocalized();
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => ok.current?.focus(), []);

  return (
    <div className="learn-overlay" role="dialog" aria-modal="true" aria-labelledby="welcome-title" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="learn-dialog learn-welcome">
        <h2 id="welcome-title">{local(title)}</h2>
        {learn && (
          <>
            <h3>{t('lesson.welcome.learn')}</h3>
            <ul className="learn-welcome-learn">
              {learn.map((point, k) => (
                <li key={k}>
                  <Rich text={local(point)} />
                </li>
              ))}
            </ul>
          </>
        )}
        {text && (
          <>
            {local(text)
              .split(/\n\s*\n/)
              .map((paragraph, k) => (
                <p key={k}>{paragraph}</p>
              ))}
            <div className="learn-welcome-sample" aria-hidden="true">
              <span className="learn-welcome-frame" />
              <span className="learn-welcome-arrow" />
              <span className="learn-spot-text">{t('lesson.welcome.sample')}</span>
            </div>
          </>
        )}
        <div className="learn-dialog-actions learn-row">
          <button ref={ok} className="learn-primary" onClick={onClose}>
            {t('lesson.welcome.start')}
          </button>
        </div>
      </div>
    </div>
  );
}
