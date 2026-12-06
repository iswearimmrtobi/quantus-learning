import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { TeacherPage } from './TeacherPage';
import { parseRoute, type Task } from './route';
import { makeExam, sheetOf } from './worksheet/sheet';
import { ELECTRICAL } from '../content/electrical/subject';
import { MATHS } from '../content/maths/subject';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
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

  it('names the one variant of a lesson that has only one, and offers the variants of one that has several', () => {
    show();
    const single = ELECTRICAL.worksheets.find((w) => w.given.length === 1)!;
    change(select(1), `lesson:${single.id}`);
    expect(select(2)).toBeUndefined();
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
});
