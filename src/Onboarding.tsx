import { LANGUAGE_NAMES, LANGUAGES } from '@quantus/i18n';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal } from './Modal';
import { useProgressImport } from './SettingsPanel';
import { LEVELS, type LearnSettings } from './settings';
import { levelText, useSubject } from './subjects';
import { useLearnT, useLocalized } from './texts';
import { IntroductionLink, markWelcomeSeen, WelcomeInfo } from './Welcome';

const STEPS = ['info', 'language', 'level', 'game'] as const;

interface Props {
  settings: LearnSettings;
  onChange(next: LearnSettings): void;
  onClose(): void;
}

/**
 * The first visit: the welcome notes (with a way to load the progress of an earlier one), then
 * the language, the level and game mode. Each choice applies at once, so closing early keeps
 * what was chosen; however it is closed, it is not shown again until `WELCOME_VERSION` rises.
 */
export function Onboarding({ settings, onChange, onClose }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const subject = useSubject();
  const [step, setStep] = useState(0);
  const { choose, input, message } = useProgressImport();
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => next.current?.focus(), [step]);
  const set = (patch: Partial<LearnSettings>) => onChange({ ...settings, ...patch });
  const close = () => {
    markWelcomeSeen();
    onClose();
  };
  const id = STEPS[step];
  const last = step === STEPS.length - 1;

  return (
    <Modal labelledBy={id === 'info' ? 'welcome-title' : 'onboarding-title'} className="learn-onboarding" onClose={close}>
      <ol className="learn-onboarding-steps" aria-label={t('onboarding.step', { n: String(step + 1), of: String(STEPS.length) })}>
        {STEPS.map((s, k) => (
          <li key={s} className={k === step ? 'learn-current' : k < step ? 'learn-done' : undefined} />
        ))}
      </ol>
      {id === 'info' && (
        <>
          <WelcomeInfo />
          <p className="learn-onboarding-import">
            <button className="learn-link" onClick={choose}>
              {t('onboarding.import')}
            </button>
            {input}
            {message && (
              <span className="learn-muted" role="status">
                {' '}
                {message}
              </span>
            )}
          </p>
        </>
      )}
      {id === 'language' && (
        <Step title={t('onboarding.language.title')} hint={t('onboarding.language.hint')}>
          {LANGUAGES.map((code) => (
            <Choice key={code} chosen={settings.language === code} onChoose={() => set({ language: code })}>
              <strong>{LANGUAGE_NAMES[code]}</strong>
            </Choice>
          ))}
        </Step>
      )}
      {id === 'level' && (
        <Step title={t('onboarding.level.title')} hint={t('onboarding.level.hint')}>
          {LEVELS.map((level) => (
            <Choice key={level} chosen={settings.level === level && settings.custom === null} onChoose={() => set({ level, custom: null })}>
              <strong>{local(levelText(subject, level).name)}</strong>
              <small className="learn-muted">{local(levelText(subject, level).meaning)}</small>
            </Choice>
          ))}
        </Step>
      )}
      {id === 'game' && (
        <Step title={t('onboarding.game.title')} hint={t('game.hint')}>
          <Choice chosen={settings.game} onChoose={() => set({ game: true })}>
            <strong>{t('onboarding.game.on')}</strong>
            <small className="learn-muted">{t('onboarding.game.on.hint')}</small>
          </Choice>
          <Choice chosen={!settings.game} onChoose={() => set({ game: false })}>
            <strong>{t('onboarding.game.off')}</strong>
            <small className="learn-muted">{t('onboarding.game.off.hint')}</small>
          </Choice>
        </Step>
      )}
      <div className="learn-dialog-actions">
        {step > 0 && (
          <button className="learn-onboarding-back" onClick={() => setStep(step - 1)}>
            {t('onboarding.back')}
          </button>
        )}
        {last && <IntroductionLink onClick={close} />}
        <button ref={next} className="learn-primary" onClick={() => (last ? close() : setStep(step + 1))}>
          {last ? t('onboarding.done') : t('onboarding.next')}
        </button>
      </div>
    </Modal>
  );
}

/** A question of the first visit: its title, a word on it, and its choices. */
function Step({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <>
      <h2 id="onboarding-title">{title}</h2>
      <p className="learn-muted">{hint}</p>
      <div className="learn-onboarding-choices" role="radiogroup" aria-labelledby="onboarding-title">
        {children}
      </div>
    </>
  );
}

/** One choice, as a card that shows when it is the one chosen. */
function Choice({ chosen, onChoose, children }: { chosen: boolean; onChoose(): void; children: ReactNode }) {
  return (
    <button role="radio" aria-checked={chosen} className="learn-onboarding-choice" onClick={onChoose}>
      {children}
    </button>
  );
}
