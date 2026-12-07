import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { LessonList } from './LessonList';
import { loadProgress, markLesson, saveProgress } from './progress';
import { introductionOf, SubjectsContext } from './subjects';
import { ELECTRICAL } from '../content/electrical/subject';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
});

let host: HTMLElement;
let root: Root | undefined;
const before = loadProgress();
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  saveProgress(before);
});

function show(game: boolean) {
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() =>
    root!.render(
      <SubjectsContext.Provider value={[ELECTRICAL]}>
        <LessonList subject={ELECTRICAL} game={game} />
      </SubjectsContext.Provider>,
    ),
  );
  return host.querySelector<HTMLDetailsElement>('details.learn-introduction');
}

describe("the subject's introduction", () => {
  const introduction = introductionOf(ELECTRICAL);

  it('heads the subject page, open with a link to each lesson while it is not finished', () => {
    const block = show(false)!;
    expect(block.open).toBe(true);
    for (const lesson of introduction) expect(block.querySelector(`a[href="#/electrical/lesson/${lesson.id}"]`)).not.toBeNull();
    // No tabs above it: the subjects are in the menu of the top bar.
    expect(host.querySelector('.learn-subjects')).toBeNull();
  });

  it('is folded once every lesson of it is done', () => {
    saveProgress(introduction.reduce((progress, lesson) => markLesson(progress, ELECTRICAL.id, lesson.id, true), loadProgress()));
    expect(show(false)!.open).toBe(false);
  });

  it('sits in the side panel of the map in game mode', () => {
    const block = show(true)!;
    expect(block.closest('.learn-world-hud-body')).not.toBeNull();
    expect(block.querySelectorAll('.learn-introduction-list a')).toHaveLength(introduction.length);
  });
});
