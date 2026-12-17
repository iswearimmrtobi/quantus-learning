import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { BookMode } from '../route';
import { viewOf } from '../worksheet/state';
import type { Worksheet } from '../worksheet/model';
import { SubjectContext } from '../subjects';
import { loadEngineForTests } from '../test/engine';
import { WorksheetView } from '../WorksheetView';
import { AnswerKeyView } from '../teacher/AnswerKeyView';
import { CardsHandout, handoutOf } from '../teacher/CardsHandout';
import { exampleSubject } from './example';
import { linkedTopic } from './linked';
import { quickAnswers } from './quickKey';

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

describe('the answer key of a sheet that links topics', () => {
  it('ends with the answers of their quick checks', async () => {
    expect(await quickAnswers(['ohm', 'power', 'ohm'].map((ref) => linkedTopic(ref, exampleSubject(), [])!), 'en')).toEqual([
      { topic: "Ohm's law", question: 'What current flows through 47 Ω at 12 V?', value: '255.3\\,\\mathrm{mA}' },
      { topic: 'Electrical power', question: 'The voltage across a resistor doubles. How does its power change?', options: ['It becomes four times as large.'] },
    ]);
    host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    await act(async () => root.render(<AnswerKeyView drawn={{ title: { en: 'Lamp' }, scenario: { en: '' }, sheets: [{ worksheet: SHEET }] }} level={2} subject={exampleSubject()} />));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 300)));
    const quick = host.querySelector('.learn-teacher-quick')!;
    expect(quick.querySelector('h4')!.textContent).toBe('Quick checks in the topics it links');
    expect(quick.querySelectorAll('tr')).toHaveLength(2);
  });
});

describe('the cards of a lesson as a handout', () => {
  it('has each topic a task links once, as its card, with no way into the book', async () => {
    const drawn = { title: { en: 'Lamp' }, scenario: { en: '' }, sheets: [{ worksheet: SHEET }] };
    expect(handoutOf([drawn, drawn])).toEqual({ cards: [], topics: ['ohm', 'power'] });
    host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const ready = vi.fn();
    await act(async () => root.render(<CardsHandout drawn={[drawn, drawn]} subject={exampleSubject()} onReady={ready} />));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 100)));
    expect([...host.querySelectorAll('article h4')].map((h) => h.textContent)).toEqual(["Ohm's law", 'Electrical power']);
    expect(host.querySelector('[data-block="solve"]')).toBeNull();
    expect(host.textContent).not.toContain('Open in the book');
    expect(ready).toHaveBeenCalledOnce();
  });
});
