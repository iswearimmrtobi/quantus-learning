import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { HomePage } from './HomePage';
import { ELECTRICAL } from '../content/electrical/subject';
import { MATHS } from '../content/maths/subject';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

let host: HTMLElement;
afterEach(() => host?.remove());

function show(game: boolean) {
  host = document.body.appendChild(document.createElement('div'));
  act(() => createRoot(host).render(<HomePage subjects={[ELECTRICAL, MATHS]} game={game} debug={false} />));
}

describe('the start page', () => {
  it('shows a card per subject, each linking to its page', () => {
    show(false);
    const links = [...host.querySelectorAll<HTMLAnchorElement>('.learn-home-subjects a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['#/electrical', '#/maths']);
    expect(host.querySelectorAll('.learn-home-subjects [role=progressbar]')).toHaveLength(2);
    expect(host.querySelector('.learn-home-world')).toBeNull();
    expect(host.querySelector('.learn-home-player')).toBeNull();
  });

  it('in game mode tops each card with its world, a dot per topic, and shows the level over all subjects', () => {
    show(true);
    expect(host.querySelector('.learn-home-player [role=progressbar]')).not.toBeNull();
    const worlds = host.querySelectorAll('.learn-home-world');
    expect([...worlds].map((w) => w.classList.contains(`learn-world-${ELECTRICAL.world}`))).toEqual([true, false]);
    expect(worlds[1].classList.contains(`learn-world-${MATHS.world}`)).toBe(true);
    expect(worlds[0].querySelectorAll('.learn-home-dot')).toHaveLength(ELECTRICAL.worksheets.length);
    expect(host.querySelectorAll('.learn-home-earned')).toHaveLength(2);
  });
});
