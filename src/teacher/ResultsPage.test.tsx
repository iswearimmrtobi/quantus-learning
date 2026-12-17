import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ELECTRICAL } from '../../content/electrical/subject';
import { fingerprint } from '../worksheet/fingerprint';
import { sheetOf } from '../worksheet/sheet';
import { layOut, slotsOf, viewOf } from '../worksheet/state';
import { encodeResult, type Result } from './resultCode';
import { ResultsPage } from './ResultsPage';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

let host: HTMLElement;
afterEach(() => host?.remove());

const lesson = ELECTRICAL.worksheets.find((w) => w.family === 'B1')!;

function result(seed: string, name: string, solvedFirst: boolean): Result {
  // As a class set gives it: one variant for every group.
  const given = lesson.given[0].id;
  const { worksheet } = sheetOf(lesson, seed, given);
  const count = slotsOf(layOut(worksheet, 'desktop', viewOf(2))).length;
  return {
    task: { kind: 'lesson', subject: 'electrical', id: lesson.id, seed, given, level: 2, fingerprint: fingerprint(worksheet) },
    name,
    seconds: 125,
    stations: Array.from({ length: count }, (_, k) => (k === 0 && !solvedFirst ? { status: 'shown' as const, tries: 3, hints: 2, warnings: 0 } : { status: 'solved' as const, tries: 0, hints: 0, warnings: 0 })),
  };
}

function paste(text: string) {
  host = document.body.appendChild(document.createElement('div'));
  act(() => createRoot(host).render(<ResultsPage subjects={[ELECTRICAL]} />));
  const area = host.querySelector('textarea')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, text);
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('the results page', () => {
  it('shows a table per task, a row per learner, and the station the class found hardest', () => {
    const ada = encodeResult(result('9a-A', 'Ada', true));
    const bea = encodeResult(result('9a-B', 'Bea', false));
    paste(`Von Ada:\nResult code: ${ada}\n\nVon Bea:\n${bea}`);
    expect(host.querySelectorAll('.learn-results-group')).toHaveLength(1);
    const rows = [...host.querySelectorAll('.learn-results-table tbody tr')];
    expect(rows.map((r) => r.querySelector('td')!.textContent)).toEqual(['Ada', 'Bea']);
    expect(rows[0].querySelectorAll('td')[2].textContent).toBe('2:05');
    expect(rows[1].querySelector('.learn-results-shown')!.textContent).toBe('◐ 3/2');
    expect(host.querySelector('.learn-results-hard')!.textContent).toBe('1/2');
    expect(host.querySelector('.learn-results-group h2')!.textContent).toContain(sheetOf(lesson, '9a-A', lesson.given[0].id).worksheet.title.en);
  });

  it('flags a code edited by hand', () => {
    const code = encodeResult(result('9a-A', 'Ada', true));
    const [prefix, , check] = code.split('.');
    // Another result's payload under this one's check, as if the stations were changed by hand.
    const other = encodeResult(result('9a-A', 'Ada', false)).split('.')[1];
    paste(`${prefix}.${other}.${check}`);
    expect(host.querySelector('.learn-results-edited .learn-results-flag')!.textContent).toBe('edited?');
    expect(host.textContent).toContain('1 of them do not match their check');
  });

  it('flags a result worked in teacher or debug mode', () => {
    paste([encodeResult({ ...result('9a-A', 'Ada', true), mode: 'teacher' }), encodeResult({ ...result('9a-B', 'Bea', true), mode: 'debug' }), encodeResult(result('9a-C', 'Cem', true))].join('\n'));
    const flags = [...host.querySelectorAll('tbody tr')].map((row) => row.querySelector('.learn-results-flag')?.textContent ?? null);
    expect(flags).toEqual(['teacher mode', 'debug mode', null]);
  });

  it('shows a task of a subject not loaded by its station numbers', () => {
    const own = result('9a-A', 'Ada', true);
    paste(encodeResult({ ...own, task: { ...own.task, subject: 'gone' } }));
    expect(host.querySelector('.learn-results-warn')!.textContent).toContain('not in the subjects loaded');
    expect(host.querySelector('.learn-results-table thead th[title]')!.getAttribute('title')).toBe('Station 1');
  });
});
