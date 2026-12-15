import { SubjectsContext } from '../subjects';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { LessonList } from '../LessonList';
import { DIGITAL_INTRO } from '../../content/digital-intro/subject';
import { ELECTRICAL } from '../../content/electrical/subject';
import { pagesOf } from './pages';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
});

/** An exam's art in any world style: castle, processor, theorem or meter. */
const EXAM_ART = '.learn-w-castle, .learn-w-cpu, .learn-w-theorem, .learn-w-meter';

let host: HTMLElement;
afterEach(() => host?.remove());

function show(props: Partial<Parameters<typeof LessonList>[0]>) {
  host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  act(() => root.render(
      <SubjectsContext.Provider value={[props.subject ?? ELECTRICAL]}>
        <LessonList subject={ELECTRICAL} game {...props} />
      </SubjectsContext.Provider>,
    ));
  return root;
}

describe('the start page', () => {
  it('shows the world map in game mode: a button for every topic, a castle for each exam', () => {
    show({});
    expect(host.querySelector(`.learn-world-${ELECTRICAL.world}`)).not.toBeNull();
    expect(host.querySelectorAll('button.learn-world-marker')).toHaveLength(ELECTRICAL.worksheets.length);
    expect(host.querySelectorAll('.learn-world-castle')).toHaveLength(ELECTRICAL.exams.length);
  });

  it('opens a topic card when a marker is chosen', () => {
    show({});
    act(() => host.querySelector<HTMLButtonElement>('button.learn-world-marker')!.click());
    expect(host.querySelector('.learn-world-card .learn-topic')).not.toBeNull();
  });

  it('opens an exam card when a castle is chosen, telling what it waits for and marking those topics', () => {
    show({});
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
    show({});
    act(() => host.querySelector(EXAM_ART)!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(host.querySelector('.learn-world-card .learn-exam-card')).not.toBeNull();
  });

  it('shows the topics as a list of cards linking to the worksheets without game mode', () => {
    show({ game: false });
    expect(host.querySelector('.learn-world')).toBeNull();
    expect(host.querySelector('.learn-stars')).toBeNull();
    expect(host.querySelectorAll('.learn-topic-list > li')).toHaveLength(ELECTRICAL.worksheets.length);
  });

  it('locks the topics waiting for others unless the order is free', () => {
    show({ game: false, free: false });
    const locked = host.querySelectorAll('.learn-topic-list .learn-is-waiting[aria-disabled]').length;
    expect(locked).toBeGreaterThan(0);
    expect(host.querySelectorAll('.learn-topic-list a.learn-card')).toHaveLength(ELECTRICAL.worksheets.length - locked);
  });

  it('covers the map with fog, cleared around what is reached', () => {
    show({});
    expect(host.querySelector('canvas.learn-world-fog')).not.toBeNull();
    expect(host.querySelectorAll('.learn-w-cloud.learn-is-clear').length).toBeGreaterThan(0);
    expect(host.querySelectorAll('.learn-w-cloud:not(.learn-is-clear)').length).toBeGreaterThan(0);
  });
});

describe('the world map in pages', () => {
  const markers = () => Array.from(host.querySelectorAll<HTMLButtonElement>('button.learn-world-marker'));
  const [prev, next] = [0, 1].map((i) => () => host.querySelectorAll<HTMLButtonElement>('.learn-world-pager button')[i]);

  it('has no pager for a subject of four milestones or fewer', () => {
    show({});
    expect(host.querySelector('.learn-world-pager')).toBeNull();
  });

  it('shows a long subject a page at a time, turned with its buttons', () => {
    show({ subject: DIGITAL_INTRO });
    const pages = pagesOf(DIGITAL_INTRO);
    expect(host.querySelector('.learn-world-pager-number')!.textContent).toMatch(/1\D+2/);
    expect(markers()).toHaveLength(pages[0].families.length);
    expect(host.querySelectorAll('.learn-world-pager-milestones > span')).toHaveLength(3);
    expect(prev().disabled).toBe(true);
    act(() => next().click());
    expect(host.querySelector('.learn-world-pager-number')!.textContent).toMatch(/2\D+2/);
    expect(markers()).toHaveLength(pages[1].families.length);
    expect(next().disabled).toBe(true);
    act(() => prev().click());
    expect(markers()).toHaveLength(pages[0].families.length);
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

  it('is linked only in debug mode', () => {
    show({ debug: true });
    expect(host.querySelector('a[href="#/electrical/map-lab"]')).not.toBeNull();
    host.remove();
    show({});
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
