import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { SettingsPanel } from './SettingsPanel';
import { DEFAULTS } from './settings';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

let host: HTMLElement;
afterEach(() => host?.remove());

function show() {
  const onClose = vi.fn();
  host = document.body.appendChild(document.createElement('div'));
  act(() => createRoot(host).render(<SettingsPanel settings={DEFAULTS} aidsFixed={false} onChange={() => {}} onClose={onClose} />));
  return onClose;
}

const press = (element: Element) => act(() => void element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));

describe('the settings', () => {
  it('close on a click beside them, not on one inside', () => {
    const onClose = show();
    press(host.querySelector('.learn-settings h2')!);
    expect(onClose).not.toHaveBeenCalled();
    press(host.querySelector('.learn-overlay')!);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('show one category at a time, chosen in the sidebar; teacher mode and the test tools under the last', () => {
    show();
    const tabs = [...host.querySelectorAll<HTMLButtonElement>('.learn-settings-nav button')];
    expect(tabs).toHaveLength(5);
    expect(host.querySelector('.learn-settings-pane select')).not.toBeNull();
    expect(host.querySelector('[name=learn-level]')).toBeNull();
    act(() => tabs[1].click());
    expect(host.querySelector('[name=learn-level]')).not.toBeNull();
    expect(tabs[1].getAttribute('aria-current')).toBe('page');
    act(() => tabs[4].click());
    expect(host.querySelectorAll('.learn-settings-pane input[type=checkbox]')).toHaveLength(2);
  });

  it('turn teacher mode on under Erweitert', () => {
    const onChange = vi.fn();
    host = document.body.appendChild(document.createElement('div'));
    act(() => createRoot(host).render(<SettingsPanel settings={DEFAULTS} aidsFixed={false} onChange={onChange} onClose={() => {}} />));
    act(() => host.querySelectorAll<HTMLButtonElement>('.learn-settings-nav button')[4].click());
    act(() => host.querySelector<HTMLInputElement>('.learn-settings-pane input[type=checkbox]')!.click());
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULTS, teacher: true });
  });
});
