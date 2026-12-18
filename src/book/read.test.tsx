import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { LessonList } from '../LessonList';
import { exampleSubject } from './example';
import { loadRead, saveRead } from './read';

vi.mock('@quantus/components/MathField', () => ({ MathField: () => null }));
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
const items = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => items.set(k, v) });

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
  items.clear();
});

describe('read marks', () => {
  it('are kept per pack, and a broken store reads as none', () => {
    saveRead('electrical', new Set(['ohm']));
    saveRead('maths', new Set(['fractions']));
    expect([...loadRead('electrical')]).toEqual(['ohm']);
    saveRead('maths', new Set());
    expect(JSON.parse(localStorage.getItem('quantus-learning.read')!)).toEqual({ electrical: ['ohm'] });
    localStorage.setItem('quantus-learning.read', '[1');
    expect(loadRead('electrical').size).toBe(0);
  });

  it('tick a topic on the page and in the chapters beside it, and stay when it opens again', () => {
    const show = () => {
      host = document.body.appendChild(document.createElement('div'));
      root = createRoot(host);
      act(() => root!.render(<LessonList subject={exampleSubject()} game={false} tab="formulas" />));
    };
    show();
    const box = host.querySelector<HTMLInputElement>('#topic-ohm .learn-book-read input')!;
    expect(box.checked).toBe(false);
    act(() => box.click());
    expect(host.querySelector<HTMLInputElement>('#topic-ohm .learn-book-read input')!.checked).toBe(true);
    expect([...host.querySelectorAll('.learn-formulary-nav .learn-book-read-tick')].map((tick) => tick.parentElement!.querySelector('a')!.textContent)).toEqual(["Ohm's law"]);
    act(() => root!.unmount());
    host.remove();
    show();
    expect(host.querySelector<HTMLInputElement>('#topic-ohm .learn-book-read input')!.checked).toBe(true);
    expect(host.querySelector<HTMLInputElement>('#topic-power .learn-book-read input')!.checked).toBe(false);
  });
});
