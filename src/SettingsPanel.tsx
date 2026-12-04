import { LANGUAGE_NAMES, LANGUAGES } from '@quantus/i18n';
import { SYSTEM_THEME } from '@quantus/theme';
import { useRef, useState } from 'react';
import { exportText, importText, loadProgress, saveProgress } from './progress';
import { AIDS_OFF, AIDS_ON, aidsOf, LEVELS, type LearnSettings } from './settings';
import { levelText, useSubject } from './subjects';
import { useLearnT, useLocalized } from './texts';

const THEMES = ['dark', 'light', 'black', 'paper', 'contrast-dark', 'contrast-light'];

interface Props {
  settings: LearnSettings;
  /** The route sets the aids; the saved ones apply again elsewhere. */
  aidsFixed: boolean;
  onChange(next: LearnSettings): void;
  onClose(): void;
}

export function SettingsPanel({ settings, aidsFixed, onChange, onClose }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  /** The levels and aids are the subject's shown. */
  const subject = useSubject();
  const set = (patch: Partial<LearnSettings>) => onChange({ ...settings, ...patch });
  return (
    <aside className="learn-settings" aria-label={t('settings')}>
      <header>
        <h2>{t('settings')}</h2>
        <button onClick={onClose}>{t('close')}</button>
      </header>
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
      <fieldset>
        <legend>{t('game')}</legend>
        <p className="learn-muted">{t('game.hint')}</p>
        <label className="learn-check">
          <input type="checkbox" checked={settings.game} onChange={(e) => set({ game: e.target.checked })} />
          {t('game.show')}
        </label>
      </fieldset>
      <fieldset>
        <legend>{t('order')}</legend>
        <p className="learn-muted">{t('order.hint')}</p>
        <label className="learn-check">
          <input type="checkbox" checked={settings.freeOrder} onChange={(e) => set({ freeOrder: e.target.checked })} />
          {t('order.free')}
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
      <ProgressFile />
    </aside>
  );
}

/** The progress saved as a file, and loaded from one: added to what this browser has. */
function ProgressFile() {
  const t = useLearnT();
  const [message, setMessage] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const save = () => {
    const url = URL.createObjectURL(new Blob([exportText(loadProgress())], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `quantus-learning-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const load = async (file: File | undefined) => {
    if (!file) return;
    const merged = importText(loadProgress(), await file.text());
    if (merged) saveProgress(merged);
    setMessage(merged ? t('progress.imported') : t('progress.unreadable'));
  };
  return (
    <fieldset>
      <legend>{t('progress')}</legend>
      <p className="learn-muted">{t('progress.hint')}</p>
      <div className="learn-row">
        <button onClick={save}>{t('progress.export')}</button>
        <button onClick={() => input.current?.click()}>{t('progress.import')}</button>
        <input ref={input} type="file" accept="application/json,.json" hidden onChange={(e) => void load(e.target.files?.[0]).then(() => (e.target.value = ''))} />
      </div>
      {message && (
        <p className="learn-muted" role="status">
          {message}
        </p>
      )}
    </fieldset>
  );
}
