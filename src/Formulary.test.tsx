import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { LessonList } from './LessonList';
import { ELECTRICAL } from '../content/electrical/subject';

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
  Element.prototype.scrollIntoView = vi.fn();
});

let host: HTMLElement;
let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

function show(card?: string, page: 'formulas' | 'start' = 'formulas', game = true) {
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(<LessonList subject={ELECTRICAL} game={game} tab={page === 'formulas' ? 'formulas' : undefined} card={card} />));
}

/** Sets the search field as typing would. */
function search(text: string) {
  const input = host.querySelector<HTMLInputElement>('input[type="search"]')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('the Formelsammlung', () => {
  it('shows every card of the subject once, in chapters, with the lessons that practise it', () => {
    show();
    const cards = [...host.querySelectorAll('article.learn-formulary-card')].map((article) => article.id);
    expect(cards.sort()).toEqual(ELECTRICAL.cards!.map((card) => `card-${card.id}`).sort());
    expect(host.querySelectorAll('section.learn-formulary-chapter').length).toBeGreaterThan(1);
    const ohm = host.querySelector('#card-ohm')!;
    expect(ohm.querySelector('.katex')).not.toBeNull();
    expect(ohm.querySelector('a[href="#/electrical/lesson/ohm"]')).not.toBeNull();
  });

  it('filters the cards by what they say, and says when none matches', () => {
    show();
    search('Wheatstone');
    expect([...host.querySelectorAll('article.learn-formulary-card')].map((article) => article.id)).toEqual(['card-bridge']);
    search('zzzz no such card');
    expect(host.querySelectorAll('article.learn-formulary-card')).toHaveLength(0);
    expect(host.textContent).toContain('zzzz no such card');
  });

  it('marks and scrolls to the card a link names', () => {
    show('divider');
    expect(host.querySelector('#card-divider')!.getAttribute('aria-current')).toBe('true');
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('is linked from the subject page, on the map and in the list', () => {
    for (const game of [true, false]) {
      show(undefined, 'start', game);
      expect(host.querySelector('a.learn-formulary-link')?.getAttribute('href'), String(game)).toBe('#/electrical/formulas');
      act(() => root?.unmount());
      host.remove();
    }
    root = undefined;
  });
});
