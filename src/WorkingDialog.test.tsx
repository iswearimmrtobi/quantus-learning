import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadEngineForTests } from './test/engine';
import { WorksheetView } from './WorksheetView';
import type { Worksheet } from './worksheet/model';
import { viewOf } from './worksheet/state';
import type { Level } from './settings';

// MathLive needs a browser; the equation's field is a plain input here.
vi.mock('@quantus/components/MathField', () => ({
  MathField: ({ value, onChange }: { value: string; onChange(latex: string): void }) => <input value={value} onChange={(e) => onChange(e.target.value)} />,
}));

/** A sheet of one value station with its working: a lamp's resistance. */
const SHEET: Worksheet = {
  id: 'lamp',
  family: 'B1',
  title: { en: 'Lamp', de: 'Lampe' },
  intro: { en: 'Ohm’s law.', de: 'Ohmsches Gesetz.' },
  scenario: { en: 'A lamp takes $0.5$ A at $12$ V.', de: 'Eine Lampe nimmt bei $12$ V $0{,}5$ A auf.' },
  parts: [
    {
      title: { en: 'a) Resistance', de: 'a) Widerstand' },
      stations: [
        {
          id: 'r',
          kind: 'A10',
          title: { en: 'Resistance $R$', de: 'Widerstand $R$' },
          question: { en: 'What resistance has the lamp?', de: 'Welchen Widerstand hat die Lampe?' },
          check: { type: 'value', expected: '24\\,\\Omega' },
          hints: [{ text: { en: 'Think.' } }, { text: { en: 'Hint.' } }, { text: { en: 'Approach.' } }],
          solution: { en: 'So.', de: 'So.' },
          working: [{ quantity: 'r', formula: '\\frac{\\sym{u}}{\\sym{i}}', values: { u: '12\\,\\mathrm{V}', i: '0.5\\,\\mathrm{A}' }, names: { r: 'R', u: 'U', i: 'I' } }],
        },
      ],
    },
  ],
  further: [],
  cards: [],
};

beforeAll(async () => {
  await loadEngineForTests();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
});

let host: HTMLElement | undefined;
afterEach(() => {
  host?.remove();
  document.querySelectorAll('.learn-overlay').forEach((overlay) => overlay.remove());
});

async function render(level: Level) {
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
        view={viewOf(level)}
        teacher={true}
        debug={false}
        language="en"
        onNew={() => {}}
        progressKey={`test/lamp/${level}`}
        lesson="lamp"
        seed="1"
        route={{ kind: 'lesson', subject: 'electrical', id: 'lamp', seed: '1' }}
      />,
    ),
  );
  return { host, root };
}

const button = (root: HTMLElement, text: string) => [...root.querySelectorAll('button')].find((b) => b.textContent === text);

/** Waits until `found` gives something, letting the engine and React run. */
async function until<T>(found: () => T | null | undefined): Promise<T> {
  for (let i = 0; i < 50; i++) {
    const value = found();
    if (value) return value;
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
  }
  throw new Error('never came');
}

/** Solves the sheet by the teacher's tools, closes the dialog at its end and opens the station, folded on solving. */
async function solveAndOpen(host: HTMLElement) {
  await act(async () => button(host, 'Solve the sheet')!.click());
  await act(async () => (await until(() => button(host, 'Stay here'))).click());
  await act(async () => host.querySelector<HTMLButtonElement>('.learn-station.solved button')!.click());
}

describe('Show working', () => {
  it('is offered once the station is solved, and shows the formula, the values and the result', async () => {
    const { host, root } = await render(2);
    expect(button(host, 'Show working')).toBeUndefined();
    await solveAndOpen(host);
    const show = await until(() => button(host, 'Show working'));
    await act(async () => show.click());
    const dialog = await until(() => (document.querySelector('.learn-working-dialog .learn-working-step.result') ? document.querySelector('.learn-working-dialog') : null));
    expect(dialog.querySelector('h2')?.textContent).toContain('Working');
    expect(dialog.querySelectorAll('.learn-working-step.substituted')).toHaveLength(1);
    expect(dialog.querySelector('.learn-working-step.result')?.textContent).toContain('24');
    await act(async () => button(dialog as HTMLElement, 'Close')!.click());
    expect(document.querySelector('.learn-working-dialog')).toBeNull();
    act(() => root.unmount());
  });

  it('is not offered on the exam level', async () => {
    const { host, root } = await render(4);
    await solveAndOpen(host);
    expect(host.querySelector('.learn-station.solved.expanded, .learn-station.solved:not(.closed)')).not.toBeNull();
    expect(button(host, 'Show working')).toBeUndefined();
    act(() => root.unmount());
  });
});
