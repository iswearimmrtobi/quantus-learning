import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { checkStation, rightAnswer, type Context } from '../check';
import { emptyAnswer, ready } from '../kinds/index';
import { LEVELS } from '../settings';
import { loadEngineForTests } from '../test/engine';
import { WorksheetView } from '../WorksheetView';
import type { Station, Worksheet } from './model';
import { layOut, slotsOf, viewOf } from './state';

// MathLive needs a browser; the equation's field is a plain input here.
vi.mock('@quantus/components/MathField', () => ({
  MathField: ({ value, onChange }: { value: string; onChange(latex: string): void }) => <input value={value} onChange={(e) => onChange(e.target.value)} />,
}));

const hints: Station['hints'] = [{ text: { en: 'Think.' } }, { text: { en: 'Hint.' } }, { text: { en: 'Approach.' } }];
const station = (id: string, kind: Station['kind'], check: Station['check'], after?: string[]): Station => ({
  id,
  kind,
  title: { en: id, de: id },
  question: { en: `Question ${id}.`, de: `Frage ${id}.` },
  check,
  hints,
  solution: { en: 'So.', de: 'So.' },
  ...(after ? { after } : {}),
});

/** A sheet of maths, with no figure: a car hired at a price per kilometre. */
const SHEET: Worksheet = {
  id: 'hire',
  family: 'M1',
  title: { en: 'Car hire', de: 'Mietwagen' },
  intro: { en: 'A linear equation.', de: 'Eine lineare Gleichung.' },
  scenario: { en: 'A car costs $30$ € a day and $0.25$ € a kilometre.', de: 'Ein Auto kostet $30$ € am Tag und $0{,}25$ € je Kilometer.' },
  parts: [
    {
      title: { en: 'a) Given and asked', de: 'a) Gegeben und gesucht' },
      stations: [
        station('given', 'A5', {
          type: 'assign',
          symbols: [
            { id: 'a', symbol: 'a' },
            { id: 'b', symbol: 'b' },
          ],
          items: [
            { value: '30', answers: ['a'] },
            { value: '0.25', answers: ['b'] },
          ],
        }),
        station('asked', 'A28', { type: 'asked', quantities: [{ id: 'K', symbol: 'K' }] }),
      ],
    },
    {
      title: { en: 'b) Set up and solve', de: 'b) Aufstellen und lösen' },
      stations: [
        station('order', 'A23', { type: 'order', steps: [{ id: 'set', text: { en: 'Set up.' } }, { id: 'solve', text: { en: 'Solve.' } }], start: ['solve', 'set'] }),
        station('equation', 'A9', { type: 'equation', expected: ['K = a + b\\cdot s', 's = \\frac{K - a}{b}'], solvedFor: 's' }, ['given']),
        station('value', 'A10', { type: 'value', expected: '200' }, ['equation']),
        station('check', 'A6', {
          type: 'choice',
          options: [
            { id: 'yes', text: { en: '$30 + 0.25\\cdot 200 = 80$', de: '$30 + 0{,}25\\cdot 200 = 80$' }, right: true },
            { id: 'no', text: { en: '$30\\cdot 200 = 80$', de: '$30\\cdot 200 = 80$' }, why: { en: 'Not so.', de: 'Nicht so.' } },
          ],
        }),
      ],
    },
  ],
  further: [],
  cards: [],
};

const context: Context = { elements: [], solution: null };

beforeAll(async () => {
  await loadEngineForTests();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
});

describe('a worksheet without a figure', () => {
  it('is laid out on every level with no circuit to draw: Gegeben typed from 2, Gesucht from 2', () => {
    for (const level of LEVELS) {
      const slots = slotsOf(layOut(SHEET, 'desktop', viewOf(level)));
      expect(slots.map((slot) => slot.station?.check.type), `level ${level}`).toEqual([
        level === 1 ? 'assign' : 'given',
        ...(level >= 2 ? ['asked'] : []),
        'order',
        'equation',
        'value',
        'choice',
      ]);
      // On the exam level nothing is locked.
      if (level === 4) expect(slots.every((slot) => !slot.station?.after)).toBe(true);
    }
  });

  it('can be solved on every level: each station’s right answer is complete and checks as right', async () => {
    for (const level of LEVELS) {
      for (const slot of slotsOf(layOut(SHEET, 'desktop', viewOf(level)))) {
        const check = slot.station!.check;
        expect(emptyAnswer(check)).toBeDefined();
        const answer = await rightAnswer(check, context, 'en');
        expect(answer, `${slot.id} on level ${level}`).not.toBeNull();
        expect(ready(check, answer!), slot.id).toBe(true);
        expect(await checkStation(check, answer!, context), `${slot.id} on level ${level}`).toMatchObject({ kind: 'right' });
      }
    }
  });

  let host: HTMLElement | undefined;
  afterEach(() => host?.remove());

  it('shows its stations beside the task card, with no figure, figure tools or Ausprobieren', async () => {
    host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    for (const level of LEVELS) {
      await act(async () =>
        root.render(
          <WorksheetView
            key={level}
            worksheet={SHEET}
            variants={[{ id: 'any', label: { en: 'Any' } }]}
            given={null}
            drawnGiven="any"
            onGiven={() => {}}
            view={viewOf(level)}
            teacher={false}
            debug={false}
            language="en"
            onNew={() => {}}
            progressKey={`test/hire/${level}`}
            lesson="hire"
            seed="1"
            route={{ kind: 'lesson', subject: 'maths', id: 'hire', seed: '1' }}
          />,
        ),
      );
      expect(host.querySelector('.learn-columns.no-figure'), `level ${level}`).not.toBeNull();
      expect(host.querySelector('.learn-splitter'), `level ${level}`).toBeNull();
      expect(host.querySelector('.learn-circuit')).toBeNull();
      expect(host.querySelector('.learn-figure-bar')).toBeNull();
      expect(host.querySelector('.learn-try')).toBeNull();
      expect(host.querySelector('.learn-taskcard')?.textContent).toContain('A car costs');
      expect(host.querySelectorAll('.learn-station')).toHaveLength(level === 1 ? 5 : 6);
    }
    act(() => root.unmount());
  });

  it('offers teacher mode solving a station or the sheet, not the test tools', async () => {
    host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    await act(async () =>
      root.render(
        <WorksheetView
          worksheet={SHEET}
          variants={[{ id: 'any', label: { en: 'Any' } }]}
          given={null}
          drawnGiven="any"
          onGiven={() => {}}
          view={viewOf(2)}
          teacher={true}
          debug={false}
          language="en"
          onNew={() => {}}
          progressKey="test/hire/teacher"
          lesson="hire"
          seed="1"
          route={{ kind: 'lesson', subject: 'maths', id: 'hire', seed: '1' }}
        />,
      ),
    );
    const buttons = [...host.querySelectorAll('.learn-tools button')].map((b) => b.textContent);
    expect(buttons).toContain('Solve the sheet');
    expect(buttons).toContain('Solve up to here');
    expect(buttons).not.toContain('Wrong value');
    expect(host.querySelector('.learn-test')).toBeNull();
    act(() => root.unmount());
  });
});
