import { useEffect, useRef } from 'react';
import { routeHash } from './route';
import { useLearnT } from './texts';
import { useSubjects } from './subjects';

/** Raised when the notes change, so everyone sees them once more. */
export const WELCOME_VERSION = '1';
const KEY = 'quantus-learning.welcome';

export const welcomeSeen = () => localStorage.getItem(KEY) === WELCOME_VERSION;

const QUANTUS_URL = 'https://github.com/iswearimmrtobi/quantus';

/** Shown on the first visit and from "About": no guarantee, the Quantus project, the use of AI. */
export function Welcome({ onClose }: { onClose(): void }) {
  const t = useLearnT();
  const first = useSubjects()[0];
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);

  const close = () => {
    localStorage.setItem(KEY, WELCOME_VERSION);
    onClose();
  };

  return (
    <div className="learn-overlay" role="dialog" aria-modal="true" aria-labelledby="welcome-title" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <div className="learn-dialog">
        <h2 id="welcome-title">
          {t('welcome.title')} <span className="learn-pill learn-beta">{t('beta')}</span>
        </h2>
        <p>{t('welcome.intro')}</p>
        <section>
          <h3>{t('welcome.correctness.title')}</h3>
          <p>{t('welcome.correctness')}</p>
        </section>
        <section>
          <h3>{t('welcome.quantus.title')}</h3>
          <p>
            {t('welcome.quantus')}{' '}
            <a href={QUANTUS_URL} target="_blank" rel="noreferrer">
              {t('welcome.quantus.link')}
            </a>
          </p>
        </section>
        <section>
          <h3>{t('welcome.ai.title')}</h3>
          <p>{t('welcome.ai')}</p>
        </section>
        <div className="learn-dialog-actions">
          {first?.introduction.length ? (
            <a
              className="learn-secondary"
              href={routeHash({ kind: 'lesson', subject: first.id, id: first.introduction[0].id })}
              onClick={close}
            >
              {t('welcome.start')}
            </a>
          ) : null}
          <button ref={button} className="learn-primary" onClick={close}>
            {t('welcome.ok')}
          </button>
        </div>
      </div>
    </div>
  );
}
