import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ProtocolView } from './ProtocolView';
import { parseRoute } from './route';
import { findResults, type ResultTask } from './teacher/resultCode';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

let host: HTMLElement;
afterEach(() => host?.remove());

const task: ResultTask = { kind: 'lesson', subject: 'electrical', id: 'ohm', seed: '9a-B', given: 'measured', level: 3, fingerprint: 'abc' };
const protocol = {
  title: 'Ohm',
  checked: 3,
  right: 2,
  rows: [
    { number: 1, title: 'What is given?', status: 'solved' as const, tries: 1, hints: 0, warnings: 0 },
    { number: 2, title: '$U_L$', status: 'started' as const, tries: 2, hints: 1, warnings: 0 },
  ],
};

function show() {
  host = document.body.appendChild(document.createElement('div'));
  act(() => createRoot(host).render(<ProtocolView protocol={protocol} started={Date.now() - 65_000} ended={Date.now()} task={task} onNew={() => {}} onFinish={() => {}} />));
}

/** Types into an input as the learner would. */
function type(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('the Protokoll', () => {
  it('copies the name, the rows, the task\'s link and a result code that gives them back', async () => {
    const write = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true });
    show();
    type(host.querySelector<HTMLInputElement>('.learn-protocol-name input')!, 'Ada');
    await act(async () => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Copy the record')!.click());
    const text = (write.mock.calls[0] as unknown as [string])[0];
    expect(text.split('\n')[0]).toBe('Name: Ada');
    const link = /Task: (\S+)/.exec(text)![1];
    expect(parseRoute(link.slice(link.indexOf('#')))).toMatchObject({ kind: 'lesson', subject: 'electrical', id: 'ohm', seed: '9a-B', given: 'measured', level: 3 });
    const [found] = findResults(text);
    expect(found.intact).toBe(true);
    expect(found.result).toMatchObject({ task, name: 'Ada', seconds: 65 });
    expect(found.result.stations).toEqual(protocol.rows.map(({ status, tries, hints, warnings }) => ({ status, tries, hints, warnings })));
  });

  it('keeps the name for the next sheet while the page is open, and stores it nowhere', () => {
    const setItem = vi.fn();
    vi.stubGlobal('localStorage', { getItem: () => null, setItem });
    show();
    type(host.querySelector<HTMLInputElement>('.learn-protocol-name input')!, 'Grace');
    host.remove();
    show();
    expect(host.querySelector<HTMLInputElement>('.learn-protocol-name input')!.value).toBe('Grace');
    expect(JSON.stringify(setItem.mock.calls)).not.toContain('Grace');
    vi.unstubAllGlobals();
  });
});
