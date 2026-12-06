import { SubjectsContext } from '../subjects';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { LessonList } from '../LessonList';
import { ELECTRICAL } from '../../content/electrical/subject';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
});

let host: HTMLElement;
afterEach(() => host?.remove());

function show(props: Partial<Parameters<typeof LessonList>[0]>) {
  host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  act(() => root.render(
      <SubjectsContext.Provider value={[ELECTRICAL]}>
        <LessonList subject={ELECTRICAL} game {...props} />
      </SubjectsContext.Provider>,
    ));
  return root;
}

describe('the start page', () => {
  it('shows the world map in game mode: a button for every topic, a castle for each exam', () => {
    show({ view: 'map', onView() {} });
    expect(host.querySelector('.learn-world-islands')).not.toBeNull();
    expect(host.querySelectorAll('button.learn-world-marker')).toHaveLength(ELECTRICAL.worksheets.length);
    expect(host.querySelectorAll('.learn-world-castle')).toHaveLength(ELECTRICAL.exams.length);
  });

  it('switches to the list with the toggle', () => {
    const onView = vi.fn();
    show({ view: 'map', onView });
    const list = [...host.querySelectorAll<HTMLButtonElement>('.learn-view-toggle button')].find((b) => b.getAttribute('aria-pressed') === 'false')!;
    act(() => list.click());
    expect(onView).toHaveBeenCalledWith('list');
  });

  it('opens a topic card when a marker is chosen', () => {
    show({ view: 'map', onView() {} });
    act(() => host.querySelector<HTMLButtonElement>('button.learn-world-marker')!.click());
    expect(host.querySelector('.learn-world-card .learn-topic')).not.toBeNull();
  });

  it('opens an exam card when a castle is chosen, telling what it waits for and marking those topics', () => {
    show({ view: 'map', onView() {} });
    act(() => host.querySelector<HTMLButtonElement>('button.learn-world-castle.learn-is-waiting')!.click());
    const card = host.querySelector('.learn-world-card .learn-exam-card')!;
    expect(card).not.toBeNull();
    expect(card.querySelector('.learn-exam-topics .learn-is-waiting')).not.toBeNull();
    expect(card.querySelector('a.learn-button')).toBeNull();
    expect(host.querySelectorAll('.learn-world-marker.learn-is-wanted').length).toBeGreaterThan(0);
    // A topic of the card chosen shows that topic's card instead.
    act(() => card.querySelector<HTMLButtonElement>('.learn-exam-topics button')!.click());
    expect(host.querySelector('.learn-exam-card')).toBeNull();
    expect(host.querySelector('.learn-world-card .learn-topic')).not.toBeNull();
  });

  it('opens an exam card when the castle itself is clicked, not only its name', () => {
    show({ view: 'map', onView() {} });
    act(() => host.querySelector('.learn-w-castle')!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(host.querySelector('.learn-world-card .learn-exam-card')).not.toBeNull();
  });

  it('shows the list view as cards linking to the worksheets', () => {
    show({ view: 'list', onView() {} });
    expect(host.querySelector('.learn-world')).toBeNull();
    expect(host.querySelector('.learn-map')).toBeNull();
    expect(host.querySelectorAll('.learn-topic-list > li')).toHaveLength(ELECTRICAL.worksheets.length);
  });

  it('locks the topics waiting for others unless the order is free', () => {
    show({ view: 'list', onView() {}, free: false });
    const locked = host.querySelectorAll('.learn-topic-list .learn-is-waiting[aria-disabled]').length;
    expect(locked).toBeGreaterThan(0);
    expect(host.querySelectorAll('.learn-topic-list a.learn-card')).toHaveLength(ELECTRICAL.worksheets.length - locked);
  });

  it('covers the map with fog, cleared around what is reached', () => {
    show({ view: 'map', onView() {} });
    expect(host.querySelector('canvas.learn-world-fog')).not.toBeNull();
    expect(host.querySelectorAll('.learn-w-cloud.learn-is-clear').length).toBeGreaterThan(0);
    expect(host.querySelectorAll('.learn-w-cloud:not(.learn-is-clear)').length).toBeGreaterThan(0);
  });

  it('shows only the list without the game parts, and no toggle', () => {
    show({ game: false, view: 'map', onView() {} });
    expect(host.querySelector('.learn-world')).toBeNull();
    expect(host.querySelector('.learn-view-toggle')).toBeNull();
    expect(host.querySelector('.learn-map')).not.toBeNull();
  });
});

describe('the Map lab', () => {
  /** Sets a range or text input as the learner would. */
  const set = (input: HTMLInputElement, value: string) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
      setter.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };

  it('is a tab only in debug mode', () => {
    show({ view: 'map', onView() {}, debug: true });
    expect(host.querySelector('a[href="#/electrical/map-lab"]')).not.toBeNull();
    host.remove();
    show({ view: 'map', onView() {} });
    expect(host.querySelector('a[href="#/electrical/map-lab"]')).toBeNull();
    host.remove();
    show({ tab: 'map-lab' });
    expect(host.querySelector('.learn-maplab-panel')).toBeNull();
  });

  it('draws as many topics as the slider says, and another world for another seed', () => {
    show({ tab: 'map-lab', debug: true });
    const [topics] = host.querySelectorAll<HTMLInputElement>('.learn-maplab-slider input[type=range]');
    expect(host.querySelectorAll('button.learn-world-marker')).toHaveLength(13);
    set(topics, '30');
    expect(host.querySelectorAll('button.learn-world-marker')).toHaveLength(30);
    const art = host.querySelector('.learn-world-art')!.innerHTML;
    set(host.querySelector<HTMLInputElement>('.learn-maplab-seed input')!, 'another');
    expect(host.querySelector('.learn-world-art')!.innerHTML).not.toBe(art);
  });

  it('marks topics done with its slider', () => {
    show({ tab: 'map-lab', debug: true });
    const done = host.querySelectorAll<HTMLInputElement>('.learn-maplab-slider input[type=range]')[3];
    set(done, '5');
    expect(host.querySelectorAll('button.learn-world-marker.learn-is-done')).toHaveLength(5);
  });
});
