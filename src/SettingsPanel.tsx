import { LANGUAGE_NAMES, LANGUAGES } from '@quantus/i18n';
import { SYSTEM_THEME } from '@quantus/theme';
import { useRef, useState } from 'react';
import { Modal } from './Modal';
import { exportText, importText, loadProgress, saveProgress } from './progress';
import { AIDS_OFF, AIDS_ON, aidsOf, LEVELS, type LearnSettings } from './settings';
import { levelText, useSubject } from './subjects';
import { useLearnT, useLocalized } from './texts';

const THEMES = ['dark', 'light', 'black', 'paper', 'contrast-dark', 'contrast-light'];

/** The settings' categories, in the order of the sidebar. */
export const CATEGORIES = ['general', 'learning', 'game', 'progress', 'advanced'] as const;
export type Category = (typeof CATEGORIES)[number];

interface Props {
  /** The category shown first. */
  initial?: Category;
  settings: LearnSettings;
  /** The route sets the aids; the saved ones apply again elsewhere. */
  aidsFixed: boolean;
  onChange(next: LearnSettings): void;
  onClose(): void;
  /** Goes through the questions of the first visit again. */
  onOnboarding?(): void;
}

/** The settings as a dialog: the categories in a sidebar, the chosen one beside them. */
export function SettingsPanel({ initial = 'general', settings, aidsFixed, onChange, onClose, onOnboarding }: Props) {
  const t = useLearnT();
  const [category, setCategory] = useState<Category>(initial);
  const set = (patch: Partial<LearnSettings>) => onChange({ ...settings, ...patch });
  return (
    <Modal labelledBy="settings-title" className="learn-settings" onClose={onClose}>
      <header>
        <h2 id="settings-title">{t('settings')}</h2>
        <button onClick={onClose}>{t('close')}</button>
      </header>
      <div className="learn-settings-body">
        <nav className="learn-settings-nav" aria-label={t('settings')}>
          {CATEGORIES.map((id) => (
            <button key={id} aria-current={id === category ? 'page' : undefined} onClick={() => setCategory(id)}>
              {t(`settings.${id}`)}
            </button>
          ))}
        </nav>
        <section className="learn-settings-pane" aria-label={t(`settings.${category}`)}>
          {category === 'general' && (
            <>
              <label>
                {t('language')}
                <select value={settings.language} onChange={(e) => set({ language: e.target.value })}>
                  {LANGUAGES.map((code) => (
                    <option key={code} value={code}>
                      {LANGUAGE_NAMES[code]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('theme')}
                <select value={settings.theme} onChange={(e) => set({ theme: e.target.value })}>
                  <option value={SYSTEM_THEME}>{t('theme.system')}</option>
                  {THEMES.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {category === 'learning' && (
            <>
              <LevelChoice settings={settings} aidsFixed={aidsFixed} onChange={onChange} />
              <fieldset>
                <legend>{t('order')}</legend>
                <p className="learn-muted">{t('order.hint')}</p>
                <label className="learn-check">
                  <input type="checkbox" checked={settings.freeOrder} onChange={(e) => set({ freeOrder: e.target.checked })} />
                  {t('order.free')}
                </label>
              </fieldset>
            </>
          )}
          {category === 'game' && (
            <fieldset>
              <legend>{t('game')}</legend>
              <p className="learn-muted">{t('game.hint')}</p>
              <label className="learn-check">
                <input type="checkbox" checked={settings.game} onChange={(e) => set({ game: e.target.checked })} />
                {t('game.show')}
              </label>
            </fieldset>
          )}
          {category === 'progress' && (
            <>
              <ProgressFile />
              {onOnboarding && (
                <fieldset>
                  <legend>{t('settings.onboarding')}</legend>
                  <p className="learn-muted">{t('settings.onboarding.hint')}</p>
                  <div className="learn-row">
                    <button onClick={onOnboarding}>{t('settings.onboarding.start')}</button>
                  </div>
                </fieldset>
              )}
            </>
          )}
          {category === 'advanced' && (
            <>
              <fieldset>
                <legend>{t('teacherMode')}</legend>
                <p className="learn-muted">{t('teacherMode.hint')}</p>
                <label className="learn-check">
                  <input type="checkbox" checked={settings.teacher} onChange={(e) => set({ teacher: e.target.checked })} />
                  {t('teacherMode.show')}
                </label>
              </fieldset>
              <fieldset>
                <legend>{t('debug')}</legend>
                <p className="learn-muted">{t('debug.hint')}</p>
                <label className="learn-check">
                  <input type="checkbox" checked={settings.debug} onChange={(e) => set({ debug: e.target.checked })} />
                  {t('debug.show')}
                </label>
              </fieldset>
            </>
          )}
        </section>
      </div>
    </Modal>
  );
}

/** The levels of the subject shown, and the aids set by hand where the subject has them. */
function LevelChoice({ settings, aidsFixed, onChange }: Pick<Props, 'settings' | 'aidsFixed' | 'onChange'>) {
  const t = useLearnT();
  const local = useLocalized();
  /** The levels and aids are the subject's shown. */
  const subject = useSubject();
  const set = (patch: Partial<LearnSettings>) => onChange({ ...settings, ...patch });
  return (
    <fieldset>
      <legend>{t('level')}</legend>
      {aidsFixed && <p className="learn-muted">{t('aids.fixed')}</p>}
      {LEVELS.map((level) => (
        <label key={level} className="learn-level">
          <input type="radio" name="learn-level" checked={settings.level === level} onChange={() => set({ level, custom: null })} />
          <span>
            {local(levelText(subject, level).name)}
            <small className="learn-muted">{local(levelText(subject, level).meaning)}</small>
          </span>
        </label>
      ))}
      {subject.aids && (
        <details className="learn-custom" open={settings.custom !== null || undefined}>
          <summary>{t('aids.custom')}</summary>
          <p className="learn-muted">
            {t('aids')}: {t('aids.hint')}
          </p>
          {subject.aids.map((aid) => (
            <label key={aid} className="learn-check">
              <input type="checkbox" checked={aidsOf(settings)[aid]} onChange={(e) => set({ custom: { ...aidsOf(settings), [aid]: e.target.checked } })} />
              {t(`aids.${aid}`)}
            </label>
          ))}
          <div className="learn-row">
            <button onClick={() => set({ custom: AIDS_ON })}>{t('aids.all')}</button>
            <button onClick={() => set({ custom: AIDS_OFF })}>{t('aids.none')}</button>
            <button disabled={settings.custom === null} onClick={() => set({ custom: null })}>
              {t('aids.level')}
            </button>
          </div>
        </details>
      )}
    </fieldset>
  );
}

/**
 * Progress loaded from a file, added to what this browser has: `choose` opens the file picker
 * (`input` is the hidden file input to render), `message` says how it went.
 */
export function useProgressImport() {
  const t = useLearnT();
  const [message, setMessage] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  const load = async (file: File | undefined) => {
    if (!file) return;
    const merged = importText(loadProgress(), await file.text());
    if (merged) saveProgress(merged);
    setMessage(merged ? t('progress.imported') : t('progress.unreadable'));
  };
  const input = (
    <input ref={ref} type="file" accept="application/json,.json" hidden onChange={(e) => void load(e.target.files?.[0]).then(() => (e.target.value = ''))} />
  );
  return { choose: () => ref.current?.click(), input, message };
}

/** The progress saved as a file, and loaded from one: added to what this browser has. */
function ProgressFile() {
  const t = useLearnT();
  const { choose, input, message } = useProgressImport();
  const save = () => {
    const url = URL.createObjectURL(new Blob([exportText(loadProgress())], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `quantus-learning-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <fieldset>
      <legend>{t('progress')}</legend>
      <p className="learn-muted">{t('progress.hint')}</p>
      <div className="learn-row">
        <button onClick={save}>{t('progress.export')}</button>
        <button onClick={choose}>{t('progress.import')}</button>
        {input}
      </div>
      {message && (
        <p className="learn-muted" role="status">
          {message}
        </p>
      )}
    </fieldset>
  );
}
