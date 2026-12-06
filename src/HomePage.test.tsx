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

describe('the start page', () => {
  it('shows a card per subject, each linking to its page', () => {
    host = document.body.appendChild(document.createElement('div'));
    act(() => createRoot(host).render(<HomePage subjects={[ELECTRICAL, MATHS]} debug={false} />));
    const links = [...host.querySelectorAll<HTMLAnchorElement>('.learn-home-subjects a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['#/electrical', '#/maths']);
    expect(host.querySelectorAll('.learn-home-subjects [role=progressbar]')).toHaveLength(2);
  });
});
