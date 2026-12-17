import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { BookMode } from '../route';
import { viewOf } from '../worksheet/state';
import type { Worksheet } from '../worksheet/model';
import { SubjectContext } from '../subjects';
import { loadEngineForTests } from '../test/engine';
import { WorksheetView } from '../WorksheetView';
import { exampleSubject } from './example';

// MathLive needs a browser; the station's field is not used here.
vi.mock('@quantus/components/MathField', () => ({ MathField: () => null }));

/** A sheet without a figure that links two topics of the example's book, one in its station's question. */
const SHEET: Worksheet = {
  id: 'lamp',
  family: 'B1',
  title: { en: 'Lamp' },
  intro: { en: 'Ohm’s law.' },
  scenario: { en: 'A lamp takes $0.5$ A at $12$ V.' },
  parts: [
    {
      title: { en: 'a) Resistance' },
      stations: [
        {
          id: 'r',
          kind: 'A10',
          title: { en: 'Resistance $R$' },
          question: { en: 'What resistance has the lamp?' },
          check: { type: 'value', expected: '24\\,\\Omega' },
          hints: [{ text: { en: 'Think.' } }, { text: { en: 'Hint.' } }, { text: { en: 'Approach.' } }],
          solution: { en: 'So.' },
          cards: ['ohm'],
        },
      ],
    },
  ],
  further: [],
  cards: [],
  topics: ['ohm', 'power'],
};

beforeAll(async () => {
  await loadEngineForTests();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
});

let host: HTMLElement | undefined;
afterEach(() => host?.remove());

async function render(book?: BookMode) {
  host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  await act(async () =>
    root.render(
      <SubjectContext.Provider value={exampleSubject()}>
        <WorksheetView
          worksheet={SHEET}
          variants={[{ id: 'any', label: { en: 'Any' } }]}
          given={null}
          drawnGiven="any"
          onGiven={() => {}}
          view={viewOf(2)}
          teacher={false}
          debug={false}
          language="en"
          onNew={() => {}}
          progressKey={`test/book/${book ?? 'open'}`}
          lesson="lamp"
          seed="1"
          route={{ kind: 'lesson', subject: 'electrical', id: 'lamp', seed: '1' }}
          book={book}
        />
      </SubjectContext.Provider>,
    ),
  );
  return host;
}

const button = (host: HTMLElement, text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === text);

describe('the topics of a sheet', () => {
  it('open as cards from the header and from a station, with the way into the book', async () => {
    const page = await render();
    expect(button(page, 'Info cards')).toBeDefined();
    act(() => button(page, "Info card: Ohm's law")!.click());
    expect(page.querySelector('.learn-cards article h3')!.textContent).toBe("Ohm's law");
    expect(button(page, 'Open in the book →')).toBeDefined();
  });

  it('are only cards where a teacher’s link says so, and none where it closes the book', async () => {
    const cards = await render('cards');
    act(() => button(cards, 'Info cards')!.click());
    expect(cards.querySelector('.learn-cards')).not.toBeNull();
    expect(button(cards, 'Open in the book →')).toBeUndefined();
    host!.remove();
    const closed = await render('closed');
    expect(button(closed, 'Info cards')).toBeUndefined();
    expect(button(closed, "Info card: Ohm's law")).toBeUndefined();
  });
});
