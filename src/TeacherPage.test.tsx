import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TeacherPage } from './TeacherPage';
import { parseRoute, type Task } from './route';
import { makeExam, sheetOf } from './worksheet/sheet';
import { practice } from './practice';
import { AIDS_ON } from './settings';
import { ELECTRICAL } from '../content/electrical/subject';
import { MATHS } from '../content/maths/subject';
import { loadEngineForTests } from './test/engine';

beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  await loadEngineForTests();
});

let host: HTMLElement;
afterEach(() => host?.remove());

function show(debug = false) {
  host = document.body.appendChild(document.createElement('div'));
  act(() => createRoot(host).render(<TeacherPage subjects={[ELECTRICAL, MATHS]} level={2} debug={debug} />));
}

const link = () => host.querySelector<HTMLInputElement>('.learn-share-link')!.value;
const task = () => parseRoute(link().slice(link().indexOf('#'))) as Task;
const select = (index: number) => host.querySelectorAll<HTMLSelectElement>('.learn-teacher-form select')[index];
const seedField = () => host.querySelector<HTMLInputElement>('.learn-teacher-form .learn-row input')!;

/** Waits, letting React and the engine work, until `found` gives something. */
async function until<T>(found: () => T | null | undefined): Promise<T> {
  for (let k = 0; k < 200; k++) {
    const result = found();
    if (result) return result;
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  }
  throw new Error('never came');
}

const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === text)!;

/** Sets a form control's value as typing or choosing would. */
function change(element: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(element, value);
    element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
}

describe('the teacher\'s page', () => {
  it('links the first task family with a new seed and the level chosen, leaving the variant to the seed', () => {
    show();
    const route = task();
    expect(route).toMatchObject({ kind: 'lesson', subject: 'electrical', id: ELECTRICAL.worksheets[0].id, level: 2 });
    const drawn = sheetOf(ELECTRICAL.worksheets[0], route.seed!);
    expect(route.given).toBeUndefined();
    expect(host.querySelector('.learn-teacher-preview h3')!.textContent).toBe(drawn.worksheet.title.en);
    expect(host.querySelector('.learn-teacher-qr path')!.getAttribute('d')).not.toBe('');
  });

  it('gives a link that opens the task it previews, with an own seed, variant and level', () => {
    show();
    const lesson = ELECTRICAL.worksheets.find((w) => w.given.length > 1)!;
    change(select(1), `lesson:${lesson.id}`);
    change(select(2), lesson.given[1].id);
    change(seedField(), 'class-7b');
    act(() => host.querySelectorAll<HTMLInputElement>('.learn-level-choice input')[3].click());
    expect(task()).toEqual({ kind: 'lesson', subject: 'electrical', id: lesson.id, seed: 'class-7b', given: lesson.given[1].id, level: 4 });
    const sheet = sheetOf(lesson, 'class-7b', lesson.given[1].id).worksheet;
    expect(host.querySelectorAll('.learn-teacher-parts li')).toHaveLength(sheet.parts.filter((part) => part.task).length);
  });

  it('links an exam, and a lesson of another subject', () => {
    show();
    const exam = ELECTRICAL.exams[0];
    change(select(1), `exam:${exam.id}`);
    expect(task()).toMatchObject({ kind: 'exam', subject: 'electrical', id: exam.id });
    expect(host.querySelectorAll('.learn-teacher-parts li')).toHaveLength(makeExam(exam, task().seed!).parts.length);
    change(select(0), 'maths');
    expect(task()).toMatchObject({ kind: 'lesson', subject: 'maths', id: MATHS.worksheets[0].id });
  });

  it('sets the Formelsammlung of the sheet in the link: open, only cards, or closed', () => {
    show();
    const single = ELECTRICAL.worksheets.find((w) => w.given.length === 1)!;
    change(select(1), `lesson:${single.id}`);
    expect(task().book).toBeUndefined();
    change(select(2), 'cards');
    expect(task().book).toBe('cards');
    change(select(2), 'closed');
    expect(task().book).toBe('closed');
  });

  it('names the one variant of a lesson that has only one, and offers the variants of one that has several', () => {
    show();
    const single = ELECTRICAL.worksheets.find((w) => w.given.length === 1)!;
    change(select(1), `lesson:${single.id}`);
    // No select of the variant: the next is the Formelsammlung's.
    expect([...select(2).options].map((o) => o.value)).toEqual(['', 'cards', 'closed']);
    expect(host.querySelector('.learn-teacher-given span')!.textContent).toBe(single.given[0].label.en);
    const several = ELECTRICAL.worksheets.find((w) => w.given.length > 2)!;
    change(select(1), `lesson:${several.id}`);
    expect(host.querySelector('.learn-teacher-given')).toBeNull();
    expect([...select(2).options].map((o) => o.value)).toEqual(['', ...several.given.map((v) => v.id)]);
  });

  it('links a lesson\'s seed gallery with the test tools on, and only then', () => {
    show();
    expect(host.querySelector('.learn-teacher-gallery')).toBeNull();
    host.remove();
    show(true);
    const lesson = ELECTRICAL.worksheets[1];
    change(select(1), `lesson:${lesson.id}`);
    expect(parseRoute(host.querySelector<HTMLAnchorElement>('.learn-teacher-gallery')!.getAttribute('href')!)).toEqual({ kind: 'gallery', subject: 'electrical', id: lesson.id });
    change(select(1), `exam:${ELECTRICAL.exams[0].id}`);
    expect(host.querySelector('.learn-teacher-gallery')).toBeNull();
  });

  it('has no link without a seed', () => {
    show();
    change(seedField(), '  ');
    expect(host.querySelector('.learn-share-link')).toBeNull();
    expect(host.querySelector('.learn-teacher-qr')).toBeNull();
  });

  it('shows the answer key on request, a row per station with the values', async () => {
    show();
    expect(host.querySelector('.learn-teacher-key')).toBeNull();
    act(() => button('Show the answer key').click());
    const rows = await until(() => (host.querySelectorAll('.learn-teacher-key tr').length ? host.querySelectorAll('.learn-teacher-key tr') : null));
    expect(rows.length).toBeGreaterThan(0);
    expect(host.querySelector('.learn-teacher-key .katex')).not.toBeNull();
    act(() => button('Hide the answer key').click());
    expect(host.querySelector('.learn-teacher-key')).toBeNull();
  });

  it('prints the task with its link and QR code, then the key, once the key is worked out', async () => {
    // What the dialog would print: the pages as they are when it opens.
    let printed: { pages: number; links: string[]; keyRows: number; printing: boolean } | null = null;
    const print = vi.spyOn(window, 'print').mockImplementation(() => {
      const pages = [...document.querySelectorAll('.learn-print .learn-print-page')];
      printed = {
        pages: pages.length,
        links: pages.flatMap((page) => [...page.querySelectorAll('.learn-print-link span')].map((span) => span.textContent!)),
        keyRows: pages[1]?.querySelectorAll('.learn-teacher-key tr').length ?? 0,
        printing: document.body.classList.contains('learn-printing'),
      };
    });
    show();
    act(() => button('Print').click());
    await until(() => printed);
    expect(printed!.pages).toBe(2);
    expect(printed!.links).toEqual([link()]);
    expect(printed!.keyRows).toBeGreaterThan(0);
    expect(printed!.printing).toBe(true);
    await until(() => !document.querySelector('.learn-print'));
    expect(document.body.classList).not.toContain('learn-printing');
    print.mockRestore();
  });

  it('gives each group of a class set its own seed and link, with the same variant unless each draws its own', () => {
    show();
    const lesson = ELECTRICAL.worksheets.find((w) => w.given.length > 2)!;
    change(select(1), `lesson:${lesson.id}`);
    change(seedField(), '9a');
    act(() => host.querySelector<HTMLInputElement>('.learn-teacher-class input[type=checkbox]')!.click());
    change(host.querySelector<HTMLInputElement>('.learn-teacher-class input[type=number]')!, '3');
    const chips = () => [...host.querySelectorAll<HTMLButtonElement>('.learn-teacher-groups button[aria-pressed]')];
    expect(chips().map((b) => b.textContent)).toEqual(['A', 'B', 'C']);
    expect(task()).toMatchObject({ seed: '9a-A', given: sheetOf(lesson, '9a-A').given });
    act(() => chips()[2].click());
    expect(task()).toMatchObject({ seed: '9a-C', given: sheetOf(lesson, '9a-A').given });
    expect(host.querySelector('.learn-teacher-preview .learn-teacher-group')!.textContent).toBe('Group C');
    // Each seed draws its own variant: the link leaves it to the seed.
    const boxes = host.querySelectorAll<HTMLInputElement>('.learn-teacher-class input[type=checkbox]');
    act(() => boxes[1].click());
    expect(task().given).toBeUndefined();
  });

  it('prints a page per group, then their keys', async () => {
    let printed: string[] | null = null;
    const print = vi.spyOn(window, 'print').mockImplementation(() => {
      printed = [...document.querySelectorAll('.learn-print .learn-print-page .learn-teacher-group')].map((g) => g.textContent!);
    });
    show();
    act(() => host.querySelector<HTMLInputElement>('.learn-teacher-class input[type=checkbox]')!.click());
    change(host.querySelector<HTMLInputElement>('.learn-teacher-class input[type=number]')!, '2');
    // A lesson with one variant names none in its links.
    if (ELECTRICAL.worksheets[0].given.length === 1) expect(task().given).toBeUndefined();
    act(() => button('Print').click());
    await until(() => printed);
    expect(printed).toEqual(['Group A', 'Group B', 'Group A', 'Group B']);
    print.mockRestore();
  });

  it('links a Gemischte Übung from the topics ticked, and previews what it draws', () => {
    show();
    change(select(1), 'lesson:practice');
    const all = ELECTRICAL.worksheets.map((w) => w.family);
    expect(task()).toMatchObject({ kind: 'lesson', id: 'practice', from: all });
    expect(task().given).toBeUndefined();
    const boxes = () => [...host.querySelectorAll<HTMLInputElement>('.learn-teacher-families input')];
    expect(boxes()).toHaveLength(all.length);
    act(() => boxes()[0].click());
    expect(task().from).toEqual(all.slice(1));
    const drawn = sheetOf(practice(ELECTRICAL.worksheets.slice(1)), task().seed!).worksheet;
    expect(host.querySelector('.learn-teacher-preview h3')!.textContent).toBe(drawn.title.en);
    // None ticked: nothing to link.
    for (const box of boxes()) if (box.checked) act(() => box.click());
    expect(host.querySelector('.learn-share-link')).toBeNull();
  });

  it('sets the aids a link gives, and a level chosen brings its own again', () => {
    show();
    const aids = () => [...host.querySelectorAll<HTMLInputElement>('.learn-teacher-aids input[type=checkbox]')];
    expect(aids().length).toBe(ELECTRICAL.aids!.length);
    expect(task().aids).toBeUndefined();
    act(() => [...host.querySelectorAll<HTMLButtonElement>('.learn-teacher-aids button')].find((b) => b.textContent === 'All on')!.click());
    expect(task().aids).toEqual(AIDS_ON);
    act(() => host.querySelectorAll<HTMLInputElement>('.learn-level-choice input')[3].click());
    expect(task()).toMatchObject({ level: 4 });
    expect(task().aids).toBeUndefined();
    // An exam sets no aids.
    change(select(1), `exam:${ELECTRICAL.exams[0].id}`);
    expect(host.querySelector('.learn-teacher-aids')).toBeNull();
  });

  it('saves a link under a name, and fills the form in from it again', () => {
    const stored = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => stored.set(k, v) });
    show();
    const lesson = ELECTRICAL.worksheets.find((w) => w.given.length > 1)!;
    change(select(1), `lesson:${lesson.id}`);
    change(seedField(), 'saved-7');
    act(() => host.querySelectorAll<HTMLInputElement>('.learn-level-choice input')[2].click());
    const saved = task();
    change(host.querySelector<HTMLInputElement>('.learn-teacher-save input')!, '10b HA 3');
    act(() => host.querySelector<HTMLButtonElement>('.learn-teacher-save button')!.click());
    expect(host.querySelector('.learn-teacher-saved b')!.textContent).toBe('10b HA 3');
    expect(stored.get('quantus-learning.teacher-links')).toContain('saved-7');
    // Another task, then the saved one back.
    change(select(1), `exam:${ELECTRICAL.exams[0].id}`);
    change(seedField(), 'other');
    act(() => [...host.querySelectorAll<HTMLButtonElement>('.learn-teacher-saved button')].find((b) => b.textContent === 'Edit')!.click());
    expect(task()).toEqual(saved);
    // Still there on the next visit; then deleted.
    host.remove();
    show();
    expect(host.querySelector('.learn-teacher-saved b')!.textContent).toBe('10b HA 3');
    act(() => host.querySelector<HTMLButtonElement>('.learn-teacher-saved button[aria-label="Delete 10b HA 3"]')!.click());
    expect(host.querySelector('.learn-teacher-saved')).toBeNull();
    vi.unstubAllGlobals();
  });

  it('shows the QR code full screen, with the link, until closed', () => {
    show();
    act(() => host.querySelector<HTMLButtonElement>('.learn-teacher-qr-button')!.click());
    const overlay = host.querySelector('.learn-teacher-projector')!;
    expect(overlay.querySelector('.learn-teacher-qr-big path')!.getAttribute('d')).toBe(host.querySelector('.learn-teacher-qr path')!.getAttribute('d'));
    expect(overlay.querySelector('.learn-teacher-projector-link')!.textContent).toBe(link());
    act(() => overlay.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(host.querySelector('.learn-teacher-projector')).toBeNull();
  });
});
