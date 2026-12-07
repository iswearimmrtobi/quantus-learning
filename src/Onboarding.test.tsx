import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Onboarding } from './Onboarding';
import { DEFAULTS, type LearnSettings } from './settings';
import { WELCOME_VERSION, welcomeSeen } from './Welcome';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
const items = new Map<string, string>();
beforeEach(() => {
  items.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => items.set(k, v) });
});

let host: HTMLElement;
afterEach(() => host?.remove());

function show() {
  let current: LearnSettings = { ...DEFAULTS, language: 'en', level: 2, game: true };
  const onClose = vi.fn();
  function Host() {
    const [settings, setSettings] = useState(current);
    current = settings;
    return <Onboarding settings={settings} onChange={setSettings} onClose={onClose} />;
  }
  host = document.body.appendChild(document.createElement('div'));
  act(() => createRoot(host).render(<Host />));
  return { settings: () => current, onClose };
}

const next = () => act(() => host.querySelector<HTMLButtonElement>('.learn-dialog-actions .learn-primary')!.click());
const choices = () => [...host.querySelectorAll<HTMLButtonElement>('.learn-onboarding-choice')];

describe('the first visit', () => {
  it('shows the notes first, with a way to load the progress', () => {
    show();
    expect(host.querySelector('#welcome-title')).not.toBeNull();
    expect(host.querySelector('.learn-onboarding-import input[type=file]')).not.toBeNull();
  });

  it('asks for language, level and game mode, each applied at once, and is seen once done', () => {
    const { settings, onClose } = show();
    expect(welcomeSeen()).toBe(false);
    next();
    act(() => choices().find((c) => c.textContent === 'Deutsch')!.click());
    expect(settings().language).toBe('de');
    next();
    act(() => choices()[0].click());
    expect(settings()).toMatchObject({ level: 1, custom: null });
    next();
    act(() => choices()[1].click());
    expect(settings().game).toBe(false);
    expect(choices()[1].getAttribute('aria-checked')).toBe('true');
    next();
    expect(onClose).toHaveBeenCalledOnce();
    expect(localStorage.getItem('quantus-learning.welcome')).toBe(WELCOME_VERSION);
  });

  it('is seen too when closed early by a click beside it', () => {
    const { onClose } = show();
    act(() => void host.querySelector('.learn-overlay')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    expect(onClose).toHaveBeenCalledOnce();
    expect(welcomeSeen()).toBe(true);
  });
});
