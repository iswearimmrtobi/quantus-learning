import { Modal } from './Modal';
import { useEffect, useRef } from 'react';
import { routeHash } from './route';
import { useLearnT } from './texts';
import { introductionOf, useSubjects } from './subjects';

/** Raised when the notes or the first visit's questions change, so everyone sees them once more. */
export const WELCOME_VERSION = '2';
const KEY = 'quantus-learning.welcome';

export const welcomeSeen = () => localStorage.getItem(KEY) === WELCOME_VERSION;
export const markWelcomeSeen = () => localStorage.setItem(KEY, WELCOME_VERSION);

const QUANTUS_URL = 'https://github.com/iswearimmrtobi/quantus';

/** The notes: no guarantee, the Quantus project, the use of AI; titled `welcome-title`. */
export function WelcomeInfo() {
  const t = useLearnT();
  return (
    <>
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
    </>
  );
}

/** The link to the subject's first lesson of the Einführung, if there is a subject. */
export function IntroductionLink({ onClick }: { onClick(): void }) {
  const t = useLearnT();
  const first = useSubjects()[0];
  return first ? (
    <a className="learn-secondary" href={routeHash({ kind: 'lesson', subject: first.id, id: introductionOf(first)[0].id })} onClick={onClick}>
      {t('welcome.start')}
    </a>
  ) : null;
}

/** "About": the notes of the first visit, without its questions. */
export function Welcome({ onClose }: { onClose(): void }) {
  const t = useLearnT();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);

  return (
    <Modal labelledBy="welcome-title" onClose={onClose}>
      <WelcomeInfo />
      <div className="learn-dialog-actions">
        <IntroductionLink onClick={onClose} />
        <button ref={button} className="learn-primary" onClick={onClose}>
          {t('welcome.ok')}
        </button>
      </div>
    </Modal>
  );
}
