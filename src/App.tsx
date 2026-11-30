import { useEffect, useMemo, useState } from 'react';
import { api } from '@quantus/api';
import { I18nContext, makeTranslate } from '@quantus/i18n';
import { useTheme } from '@quantus/theme';
import { loadEngine } from './engine/tauri-core';
import { LESSONS } from './lessons';
import { LessonView } from './LessonView';
import { SettingsPanel } from './SettingsPanel';
import { useLearnSettings } from './settings';
import { useLearnT, useLocalized } from './texts';
import { Welcome, welcomeSeen } from './Welcome';

export function App() {
  const [settings, setSettings] = useLearnSettings();
  const [ready, setReady] = useState(false);
  const i18n = useMemo(() => ({ language: settings.language, t: makeTranslate(settings.language) }), [settings.language]);
  useTheme(settings.theme);

  // The engine writes its steps and messages in the chosen language.
  useEffect(() => {
    let current = true;
    void loadEngine()
      .then(() => api.settings())
      .then((engine) => api.saveSettings({ ...engine, language: settings.language }))
      .then(() => current && setReady(true));
    return () => {
      current = false;
    };
  }, [settings.language]);

  return (
    <I18nContext.Provider value={i18n}>
      <Shell ready={ready} settings={settings} onSettings={setSettings} />
    </I18nContext.Provider>
  );
}

function Shell({ ready, settings, onSettings }: { ready: boolean; settings: ReturnType<typeof useLearnSettings>[0]; onSettings(next: typeof settings): void }) {
  const t = useLearnT();
  const local = useLocalized();
  const [lessonId, setLessonId] = useState(LESSONS[0].id);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(() => !welcomeSeen());
  const lesson = LESSONS.find((l) => l.id === lessonId) ?? LESSONS[0];

  return (
    <div className="learn-app">
      <header className="learn-topbar">
        <strong>{t('title')}</strong>
        <select aria-label={t('lesson')} value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
          {LESSONS.map((l) => (
            <option key={l.id} value={l.id}>
              {local(l.title)}
            </option>
          ))}
        </select>
        <span className="learn-spacer" />
        <button onClick={() => setWelcomeOpen(true)}>{t('about')}</button>
        <button onClick={() => setSettingsOpen((open) => !open)}>{t('settings')}</button>
      </header>
      <main className="learn-main">
        {ready ? <LessonView key={lesson.id} lesson={lesson} aids={settings.aids} language={settings.language} /> : <p className="learn-muted learn-loading">{t('loading')}</p>}
        {settingsOpen && <SettingsPanel settings={settings} onChange={onSettings} onClose={() => setSettingsOpen(false)} />}
      </main>
      <footer className="learn-footer">
        {t('footer.powered')}{' '}
        <a href="https://quantus.tobifrosch.dev" target="_blank" rel="noreferrer">
          Quantus
        </a>
        {__QUANTUS_VERSION__ && <span className="learn-muted"> {__QUANTUS_VERSION__}</span>}
      </footer>
      {welcomeOpen && <Welcome onClose={() => setWelcomeOpen(false)} />}
    </div>
  );
}
