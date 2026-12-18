import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { InfoCards } from '../InfoCards';
import { LessonList } from '../LessonList';
import { SubjectContext } from '../subjects';
import { loadEngineForTests } from '../test/engine';
import { exampleSubject } from './example';
import { findTopic, parseChapter, piecesOf, subjectBook } from './model';
import { proseHtml } from './markdown';
import { derivationTex } from './text-blocks';


// MathLive needs a browser; a circuit block loads the editor that brings it.
vi.mock('@quantus/components/MathField', () => ({ MathField: () => null }));
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

// The page draws the subject's lessons by the engine to find the topics they link.
beforeAll(loadEngineForTests);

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

describe('the book of a pack', () => {
  const subject = exampleSubject();
  const book = subjectBook(subject)!;

  it('has the chapters in order, each its topics with their titles per language', () => {
    expect(book.chapters.map((c) => c.id)).toEqual(['basics', 'basic-circuit']);
    const circuit = book.chapters[1];
    expect(circuit.title).toEqual({ de: 'Grundstromkreis', en: expect.any(String) });
    expect(circuit.topics.map((t) => t.id)).toEqual(['ohm', 'power']);
    expect(circuit.topics[0].title.de).toBe('Ohmsches Gesetz');
    expect(circuit.topics[0].needs).toEqual(['quantities']);
    expect(findTopic(book, 'node')?.id).toBe('junction');
  });

  it('cuts a topic into prose, blocks, sections and inline blocks; its card holds those marked card', () => {
    const ohm = findTopic(book, 'ohm')!;
    const pieces = piecesOf(book, ohm, 'de');
    expect(pieces.map((p) => (p.kind === 'block' ? p.id : p.kind === 'inline' ? p.block : p.kind))).toEqual(['prose', 'law', 'symbols', 'prose', 'ui-plot', 'section', 'solve', 'pitfall', 'check']);
    const card = piecesOf(book, ohm, 'de', true);
    expect(card.map((p) => (p.kind === 'block' ? p.id : p.kind === 'inline' ? p.block : p.kind))).toEqual(['law', 'symbols', 'ui-plot', 'pitfall']);
  });

  it('reads a chapter without a fence of another kind breaking it', () => {
    const parsed = parseChapter('# T\n\nIntro.\n\n## A {#a}\n\nText.\n\n```note card\nA *note*.\n```\n\n{{x}}\n');
    expect(parsed.title).toBe('T');
    expect(parsed.intro).toEqual([{ kind: 'prose', markdown: 'Intro.' }]);
    expect(parsed.topics[0].pieces).toEqual([
      { kind: 'prose', markdown: 'Text.' },
      { kind: 'inline', block: 'note', markdown: 'A *note*.', card: true },
      { kind: 'block', id: 'x' },
    ]);
  });

  it('writes prose with LaTeX, terms, values per language and topic links; raw HTML stays text', () => {
    const env = { language: 'de', topic: (ref: string) => (ref === 'ohm' ? { href: '#/x', title: 'Ohm' } : undefined) };
    const html = proseHtml('Ein **Widerstand**{term} bei {0.5 mA}, $U = R I$, siehe [[ohm]] und [[nowhere|da]]. <b>x</b>', env);
    expect(html).toContain('class="learn-term"');
    expect(html).toContain('data-term="Widerstand"');
    expect(html).not.toContain('{term}');
    expect(html).toContain('class="learn-value"');
    expect(html).toContain('0{,}5');
    expect(html).toContain('class="katex"');
    expect(html).toContain('<a class="learn-topic-link" href="#/x">Ohm</a>');
    expect(html).toContain('<span class="learn-topic-link">da</span>');
    expect(html).toContain('&lt;b&gt;');
    expect(proseHtml('[Quelle](https://example.org)', env)).toContain('target="_blank" rel="noopener noreferrer"');
  });

  it('is the Formelsammlung page of the subject: chapters, topics, prose, a topic a link names marked', () => {
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    act(() => root!.render(<LessonList subject={subject} game={false} tab="formulas" card="ohm" />));
    expect([...host.querySelectorAll('section.learn-formulary-chapter')].map((s) => s.id)).toEqual(['chapter-basics', 'chapter-basic-circuit', 'glossary']);
    const ohm = host.querySelector('#topic-ohm')!;
    expect(ohm.getAttribute('aria-current')).toBe('true');
    expect(ohm.querySelector('h3')!.textContent).toBe("Ohm's law");
    expect(ohm.querySelector('.learn-term')!.textContent).toBe('resistor');
    expect(ohm.querySelector('a.learn-topic-link')!.getAttribute('href')).toBe('#/electrical/formulas?card=quantities');
    expect(ohm.querySelector('#topic-ohm-solved-for')).not.toBeNull();
    expect(ohm.querySelectorAll('[data-block]')).toHaveLength(5);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });
});

describe('the search on the page', () => {
  it('leaves the topics and chapters that hold the text, or says none does', () => {
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    act(() => root!.render(<LessonList subject={exampleSubject()} game={false} tab="formulas" />));
    const input = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    const type = (text: string) =>
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    type('steeper');
    expect([...host.querySelectorAll('article.learn-book-topic')].map((a) => a.id)).toEqual(['topic-ohm']);
    expect([...host.querySelectorAll('section.learn-formulary-chapter')].map((s) => s.id)).toEqual(['chapter-basic-circuit']);
    expect([...host.querySelectorAll('.learn-formulary-nav ol ol a')].map((a) => a.textContent)).toEqual(["Ohm's law"]);
    type('nothing like this');
    expect(host.querySelector('article.learn-book-topic')).toBeNull();
    expect(host.textContent).toContain('No topic matches “nothing like this”.');
  });
});

describe('the glossary on the page', () => {
  it('stands under the chapters, each entry linking its topic, and follows the search', () => {
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    act(() => root!.render(<LessonList subject={exampleSubject()} game={false} tab="formulas" />));
    const glossary = host.querySelector('section#glossary')!;
    expect(glossary.querySelector('h2')!.textContent).toBe('Glossary');
    const resistor = [...glossary.querySelectorAll('dl > div')].find((d) => d.querySelector('dt')!.textContent === 'resistor')!;
    expect(resistor.querySelector('dt a')!.getAttribute('href')).toBe('#/electrical/formulas?card=ohm');
    expect(resistor.querySelector('dd .learn-term')!.textContent).toBe('resistor');
    expect(resistor.querySelector('dd')!.textContent).toContain("→ Ohm's law");
    expect([...host.querySelectorAll('.learn-formulary-nav > ol > li > a')].map((a) => a.textContent).at(-1)).toBe('Glossary');
    const input = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'resistor');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect([...host.querySelectorAll('section#glossary dt')].map((dt) => dt.textContent)).toEqual(['resistor']);
  });
});

describe('printing from the page', () => {
  it('prints one chapter whole, or only its cards, then shows the whole page again', async () => {
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    act(() => root!.render(<LessonList subject={exampleSubject()} game={false} tab="formulas" />));
    const printed: { chapters: string[]; blocks: string[] }[] = [];
    const print = vi.spyOn(window, 'print').mockImplementation(() =>
      void 
      printed.push({
        chapters: [...host.querySelectorAll('section.learn-formulary-chapter')].map((s) => s.id),
        // The glossary is not printed with a chapter.
        blocks: [...host.querySelectorAll('#topic-ohm [data-block]')].map((b) => b.getAttribute('data-block')!),
      }),
    );
    const press = async (chapter: string, label: string) => {
      const button = [...host.querySelectorAll(`#chapter-${chapter} .learn-book-print button`)].find((b) => b.textContent === label)!;
      await act(async () => (button as HTMLButtonElement).click());
      await vi.waitFor(() => expect(printed).toHaveLength(press.count + 1));
      press.count++;
      act(() => window.dispatchEvent(new Event('afterprint')));
    };
    press.count = 0;
    await press('basic-circuit', 'Print its cards');
    expect(printed[0]).toEqual({ chapters: ['chapter-basic-circuit'], blocks: ['law', 'symbols', 'ui-plot'] });
    await press('basic-circuit', 'Print the chapter');
    expect(printed[1].chapters).toEqual(['chapter-basic-circuit']);
    expect(printed[1].blocks).toContain('solve');
    expect(host.querySelectorAll('section.learn-formulary-chapter')).toHaveLength(3);
    print.mockRestore();
  });
});

describe('the links under a topic', () => {
  it('lists the lessons that practise it, the topics it builds on and those that link it, once the engine drew the lessons', async () => {
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    await act(async () => root!.render(<LessonList subject={exampleSubject()} game={false} tab="formulas" />));
    const lines = (id: string) => [...host.querySelectorAll(`#topic-${id} .learn-book-links p`)].map((p) => p.textContent);
    expect(lines('quantities')).toEqual(['Practised in: T3 Marking the figure, B1 Ohm\'s law', "Linked from: Ohm's law"]);
    expect(lines('ohm')).toEqual(["Practised in: B1 Ohm's law", 'Builds on: Quantities']);
    expect(host.querySelector('#topic-ohm .learn-book-links a')!.getAttribute('href')).toBe('#/electrical/lesson/ohm');
    expect(lines('power')).toEqual(["Builds on: Ohm's law"]);
  });
});

describe('the blocks of text', () => {
  const subject = exampleSubject();

  it('draws formulas, derivations, symbol tables with names and units from the book, an inline pitfall', () => {
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    act(() => root!.render(<LessonList subject={subject} game={false} tab="formulas" />));
    const ohm = host.querySelector('#topic-ohm')!;
    expect(ohm.querySelector('[data-block="law"] .katex-display')).not.toBeNull();
    const symbols = [...ohm.querySelectorAll('[data-block="symbols"] tr')].map((row) => row.querySelector('td')!.textContent);
    expect(symbols).toEqual(['voltage', 'resistance', 'current']);
    expect(ohm.querySelector('[data-block="symbols"] tr td:last-child .katex')).not.toBeNull();
    expect(ohm.querySelector('[data-block="solve"] .katex-display')!.textContent).toMatch(/\|\s:\sR/);
    expect(ohm.querySelector('aside.learn-block-pitfall')!.textContent).toContain('Typical mistake');
  });
});

describe('derivationTex', () => {
  it('aligns at the first = outside braces and escapes the reasons', () => {
    expect(derivationTex([{ step: 'x_{a=b} = 1' }, { step: 'y', reason: '50 % & more' }])).toBe('\\begin{aligned}x_{a=b} &= 1 \\\\ &y && \\text{50 \\% \\& more}\\end{aligned}');
  });
});

describe('an image of the book', () => {
  it('shows the image through <img> with its alt text, its source and licence under it', () => {
    const subject = exampleSubject();
    const book = subjectBook(subject)!;
    const power = findTopic(book, 'power')!;
    power.blocks.photo = { image: { file: 'images/lamp.svg', alt: 'more.option.twice', source: 'https://example.org/lamp', licence: 'CC-BY-4.0' } };
    power.body.en = [...power.body.en!, { kind: 'block', id: 'photo' }];
    book.images['images/lamp.svg'] = 'data:image/svg+xml;base64,PHN2Zy8+';
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    act(() => root!.render(<LessonList subject={subject} game={false} tab="formulas" />));
    const figure = host.querySelector('#topic-power [data-block="photo"] figure')!;
    expect(figure.querySelector('img')!.getAttribute('src')).toBe('data:image/svg+xml;base64,PHN2Zy8+');
    expect(figure.querySelector('img')!.getAttribute('alt')).toBe('It doubles.');
    expect(figure.querySelector('figcaption')!.textContent).toBe('Source: https://example.org/lamp · Licence: CC-BY-4.0');
    expect(figure.querySelector('figcaption a')!.getAttribute('rel')).toBe('noopener noreferrer');
  });
});

describe('side by side', () => {
  it('puts the figure in one column and the text in the other', () => {
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    act(() => root!.render(<LessonList subject={exampleSubject()} game={false} tab="formulas" />));
    const side = host.querySelector('#topic-power .learn-block-side-by-side')!;
    expect(side.querySelector('.learn-side-figure [data-block="lamp"]')).not.toBeNull();
    expect(side.querySelector('.learn-side-text')!.textContent).toMatch(/voltage/);
  });
});

describe('a topic on a sheet', () => {
  const subject = exampleSubject();
  const show = (cardsOnly: boolean, open = 'ohm') => {
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    act(() =>
      root!.render(
        <SubjectContext.Provider value={subject}>
          <InfoCards cards={[]} topics={['ohm', 'power', 'nowhere']} open={open} onOpen={() => {}} onClose={() => {}} cardsOnly={cardsOnly} />
        </SubjectContext.Provider>,
      ),
    );
  };

  it('opens as its card: the pieces marked card, the topics found listed', () => {
    show(false);
    expect([...host.querySelectorAll('.learn-cards nav button')].map((b) => b.textContent)).toEqual(["Ohm's law", 'Electrical power']);
    const card = host.querySelector('.learn-cards article')!;
    expect([...card.querySelectorAll('[data-block]')].map((b) => b.getAttribute('data-block'))).toEqual(['law', 'symbols', 'ui-plot']);
    expect(card.querySelector('.learn-block-pitfall')).not.toBeNull();
    expect(card.querySelector('#topic-ohm-solved-for')).toBeNull();
  });

  it('opens whole in a side panel from "Open in the book", and goes back to its card', () => {
    show(false);
    const open = [...host.querySelectorAll('.learn-cards button')].find((b) => b.textContent === 'Open in the book →')!;
    act(() => (open as HTMLButtonElement).click());
    const panel = host.querySelector('aside.learn-book-panel')!;
    expect(panel.querySelector('h2')!.textContent).toBe("Ohm's law");
    expect(panel.querySelector('[data-block="solve"]')).not.toBeNull();
    expect(panel.querySelector('article > p.learn-muted a')!.getAttribute('href')).toBe('#/electrical/formulas?card=ohm');
    act(() => panel.querySelector('button')!.click());
    expect(host.querySelector('aside.learn-book-panel')).toBeNull();
    expect(host.querySelector('.learn-cards')).not.toBeNull();
  });

  it('stays a card in exam mode and at level 4: no way into the book', () => {
    show(true);
    expect(host.textContent).not.toContain('Open in the book');
  });
});
