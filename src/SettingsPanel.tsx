import { LANGUAGE_NAMES, LANGUAGES } from '@quantus/i18n';
import { SYSTEM_THEME } from '@quantus/theme';
import { AIDS_OFF, AIDS_ON, type Aids, type LearnSettings } from './settings';
import { useLearnT } from './texts';

const THEMES = ['dark', 'light', 'black', 'paper', 'contrast-dark', 'contrast-light'];
const AIDS: (keyof Aids)[] = ['junctions', 'currentArrows', 'voltageArrows', 'loops', 'working'];

interface Props {
  settings: LearnSettings;
  /** The route sets the aids; the saved ones apply again elsewhere. */
  aidsFixed: boolean;
  onChange(next: LearnSettings): void;
  onClose(): void;
}

export function SettingsPanel({ settings, aidsFixed, onChange, onClose }: Props) {
  const t = useLearnT();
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
        <legend>{t('aids')}</legend>
        <p className="learn-muted">{t('aids.hint')}</p>
        {aidsFixed && <p className="learn-muted">{t('aids.fixed')}</p>}
        {AIDS.map((aid) => (
          <label key={aid} className="learn-check">
            <input type="checkbox" checked={settings.aids[aid]} onChange={(e) => set({ aids: { ...settings.aids, [aid]: e.target.checked } })} />
            {t(`aids.${aid}`)}
          </label>
        ))}
        <div className="learn-row">
          <button onClick={() => set({ aids: AIDS_ON })}>{t('aids.all')}</button>
          <button onClick={() => set({ aids: AIDS_OFF })}>{t('aids.none')}</button>
        </div>
      </fieldset>
    </aside>
  );
}
