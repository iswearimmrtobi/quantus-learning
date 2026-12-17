import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ShareLink } from './ShareLink';
import { parseRoute, type Task } from './route';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

let host: HTMLElement;
afterEach(() => host?.remove());

function show(route: Task, teacher: boolean) {
  host = document.body.appendChild(document.createElement('div'));
  act(() => createRoot(host).render(<ShareLink route={route} level={3} teacher={teacher} onClose={() => {}} />));
}

const linked = () => parseRoute(new URL(host.querySelector<HTMLInputElement>('.learn-share-link')!.value).hash) as Task;
const TASK: Task = { kind: 'lesson', subject: 'electrical', id: 'ohm', seed: 'abc', part: 'b' };

describe('the shared link', () => {
  it('is the task as it is for a learner, with no level to choose', () => {
    show(TASK, false);
    expect(host.querySelector('[name=share-level]')).toBeNull();
    expect(linked()).toMatchObject({ kind: 'lesson', subject: 'electrical', id: 'ohm', seed: 'abc' });
    expect(linked().level).toBeUndefined();
    expect(linked().part).toBeUndefined();
  });

  it('keeps a level the link opened fixed', () => {
    show({ ...TASK, level: 4 }, false);
    expect(linked().level).toBe(4);
  });

  it('fixes the level chosen in teacher mode', () => {
    show(TASK, true);
    const levels = host.querySelectorAll<HTMLInputElement>('[name=share-level]');
    expect(levels).toHaveLength(4);
    expect(linked().level).toBe(3);
    act(() => levels[3].click());
    expect(linked().level).toBe(4);
  });
});
