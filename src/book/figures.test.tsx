import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { LessonList } from '../LessonList';
import { loadEngineForTests } from '../test/engine';
import { bookCircuit } from './circuit';
import { exampleSubject } from './example';
import { route, lines } from './diagram';
import { logicFigure } from './figures';
import { stopsOf } from './interactive';

// MathLive needs a browser.
vi.mock('@quantus/components/MathField', () => ({ MathField: () => null }));

beforeAll(async () => {
  await loadEngineForTests();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

describe('the circuit of a block', () => {
  it('lays out a loop with its parts worked out at the params', async () => {
    const circuit = (await bookCircuit({ loop: [{ id: 'U', kind: 'voltageSource', u: 'u' }, { id: 'R', kind: 'resistor', r: '2 * r', frame: 'device', label: 'lamp', card: 'power' }] }, { u: 12, r: 12 }))!;
    const byId = Object.fromEntries(circuit.elements.map((e) => [e.id, e]));
    expect(byId.U.u).toBe('12V');
    expect(byId.R.r).toBe('24\\Omega');
    expect(circuit.frames).toEqual([expect.objectContaining({ id: 'device', members: ['R'], labelKey: 'lamp', card: 'power' })]);
  });

  it('frames a run of parts together, the left side of the loop a real source', async () => {
    const circuit = (await bookCircuit(
      {
        loop: [{ id: 'Uq', kind: 'voltageSource', u: 12 }, { id: 'Ri', kind: 'resistor', r: 0.5 }, { id: 'R', kind: 'resistor', r: 10 }],
        frames: [{ id: 'source', parts: ['Uq', 'Ri'], label: 'battery', box: true, terminals: ['A', 'B'] }],
      },
      {},
    ))!;
    const source = circuit.frames.find((f) => f.id === 'source')!;
    expect(source.members).toEqual(expect.arrayContaining(['Uq', 'Ri']));
    expect(source.members).not.toContain('R');
    expect(source.closed).toBe(true);
    expect(source.terminals.map((t) => t.name)).toEqual(['A', 'B']);
    const [uq, ri, r] = ['Uq', 'Ri', 'R'].map((id) => circuit.elements.find((e) => e.id === id)!);
    expect(uq.x).toBe(ri.x);
    expect(r.x).not.toBe(uq.x);
  });

  it('closes a parallel on its first branch, and binds the fields of drawn elements', async () => {
    const circuit = (await bookCircuit({ parallel: [{ series: [{ id: 'V', kind: 'voltageSource', u: 10 }, { id: 'R1', kind: 'resistor', r: 1 }] }, { id: 'R2', kind: 'resistor', r: 2 }, { id: 'R3', kind: 'resistor', r: 3 }] }, {}))!;
    expect(circuit.elements.filter((e) => e.kind !== 'wire').map((e) => e.id).sort()).toEqual(['R1', 'R2', 'R3', 'V']);
    const drawn = (await bookCircuit({ elements: [{ id: 'R1', kind: 'resistor', x: 0, y: 0, rotation: 0, r: '1' }], bind: { 'R1.r': 'r * 1000' } }, { r: 4.7 }))!;
    expect(drawn.elements[0].r).toBe('4700\\Omega');
  });

  it('draws the topologies written shorter: a divider, the R–2R ladder, a Thévenin network', async () => {
    const ids = (c: { elements: { id: string; kind: string }[] } | null) => c!.elements.filter((e) => e.kind !== 'wire').map((e) => e.id).sort();
    const source = { id: 'U', kind: 'voltageSource', u: 'u' };
    expect(ids(await bookCircuit({ divider: { source, top: { id: 'R1', kind: 'resistor', r: 1 }, bottom: { id: 'R2', kind: 'resistor', r: 2 }, load: { id: 'RL', kind: 'resistor', r: 10 } } }, { u: 5 }))).toEqual(['R1', 'R2', 'RL', 'U']);
    const ladder = (await bookCircuit({ ladder: { source, rungs: 2, r: 'r' } }, { u: 5, r: 1 }))!;
    expect(ids(ladder)).toEqual(['Rp1', 'Rp2', 'Rs1', 'Rt', 'U']);
    expect(ladder.elements.find((e) => e.id === 'Rt')!.r).toBe('2\\Omega');
    expect(ids(await bookCircuit({ thevenin: { sources: [source], above: [{ id: 'R1', kind: 'resistor', r: 1 }], middle: { id: 'R2', kind: 'resistor', r: 2 }, load: { id: 'RL', kind: 'resistor', r: 3 } } }, { u: 5 }))).toEqual(['R1', 'R2', 'RL', 'U']);
  });
});

describe('the logic of a block', () => {
  it('takes the values from the ones, or works them out from an expression', async () => {
    const table = await logicFigure('table', { inputs: ['a', 'b'], ones: [3], 'dont-cares': [0] });
    expect(table.function.values).toEqual(['-', '0', '0', '1']);
    const kmap = await logicFigure('kmap', { inputs: ['a', 'b'], expression: 'a \\lor b' });
    expect(kmap.function.values).toEqual(['0', '1', '1', '1']);
    const circuit = await logicFigure('circuit', { inputs: ['a', 'b'], ones: [1, 2] });
    expect(circuit.expression).toBeTruthy();
  });
});

describe('a circuit block on the page', () => {
  it('shows the circuit in the read-only editor, with its values solved', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    await act(async () => root.render(<LessonList subject={exampleSubject()} game={false} tab="formulas" />));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 200)));
    const block = host.querySelector('#topic-power [data-block="lamp"] .learn-book-circuit')!;
    expect(block).not.toBeNull();
    expect(block.querySelector('svg')).not.toBeNull();
    expect(block.textContent).toContain('I = 500mA');
    expect(block.querySelector('.learn-working .learn-muted')).toBeNull();
    act(() => root.unmount());
    host.remove();
  });
});

describe('a block diagram', () => {
  it('routes arrows straight in a row or column, else across the middle between the columns', () => {
    expect(route([0, 0], [1, 0]).points).toEqual([{ x: 154, y: 57 }, { x: 190, y: 57 }]);
    expect(route([0, 0], [0, 1]).points).toEqual([{ x: 92, y: 81 }, { x: 92, y: 123 }]);
    expect(route([0, 0], [2, 1]).points).toEqual([{ x: 154, y: 57 }, { x: 252, y: 57 }, { x: 252, y: 147 }, { x: 350, y: 147 }]);
  });

  it('puts a long text on two lines', () => {
    expect(lines('Netzteil')).toEqual(['Netzteil']);
    expect(lines('Gleichrichter mit Glättung')).toEqual(['Gleichrichter', 'mit Glättung']);
  });
});

describe('sliders and quick checks', () => {
  /** The example's Formelsammlung, rendered, the circuit and checks loaded. */
  async function page() {
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    await act(async () => root.render(<LessonList subject={exampleSubject()} game={false} tab="formulas" />));
    await settle();
    return { host, done: () => (act(() => root.unmount()), host.remove()) };
  }
  const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 250)));
  /** Sets a field as typing or dragging would. */
  const set = (input: HTMLInputElement, value: string) =>
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

  it('stops a slider at its range’s values, or a hundred steps across it', () => {
    expect(stopsOf({ range: '1..24', value: 12 })).toHaveLength(24);
    expect(stopsOf({ range: 'E12(100..1k)', value: 470 })).toContain(470);
    expect(stopsOf({ value: 3 })).toEqual([3]);
  });

  it('solves the circuit anew as its slider moves', async () => {
    const { host, done } = await page();
    const lamp = host.querySelector('#topic-power [data-block="lamp"]')!;
    const slider = lamp.querySelector<HTMLInputElement>('input[type="range"]')!;
    expect(slider.getAttribute('aria-valuetext')).toBe('u = 12 V');
    expect(lamp.textContent).toContain('I = 500mA');
    set(slider, '23');
    await settle();
    await settle();
    expect(lamp.textContent).toContain('I = 1A');
    done();
  });

  it('moves a plot’s curve with its slider', async () => {
    const { host, done } = await page();
    const plot = host.querySelector('#topic-ohm [data-block="ui-plot"]')!;
    // The y axis fits the curve, so a line through 0 looks the same: its ticks tell.
    const ticks = () => [...plot.querySelectorAll('.learn-graph-tick')].map((t) => t.textContent).join(' ');
    const before = ticks();
    set(plot.querySelector<HTMLInputElement>('input[type="range"]')!, '0');
    await settle();
    expect(ticks()).not.toBe(before);
    done();
  });

  it('checks a value like a value station, and a choice by its right options; nothing is kept', async () => {
    const { host, done } = await page();
    const value = host.querySelector('#topic-ohm [data-block="check"]')!;
    const verdict = async (typed: string) => {
      set(value.querySelector<HTMLInputElement>('input[type="text"]')!, typed);
      await act(async () => value.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
      await settle();
      return value.querySelector('.learn-book-verdict')?.textContent;
    };
    expect(await verdict('255 mA')).toBe('Right!');
    expect(await verdict('0.255')).toMatch(/unit is missing/);
    expect(await verdict('2 A')).toBe('Not quite. Try again.');
    const choice = host.querySelector('#topic-power [data-block="more"]')!;
    const radios = [...choice.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    expect(radios).toHaveLength(3);
    act(() => radios[1].click());
    await act(async () => choice.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(choice.querySelector('.learn-book-verdict')!.textContent).toBe('Right!');
    act(() => radios[0].click());
    await act(async () => choice.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(choice.querySelector('.learn-book-verdict')!.textContent).toBe('Not quite. Try again.');
    done();
  });
});
