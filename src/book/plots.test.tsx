import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { LessonList } from '../LessonList';
import { loadEngineForTests } from '../test/engine';

import { exampleSubject } from './example';
import { computePlot } from './plots';


// MathLive needs a browser; a circuit block loads the editor that brings it.
vi.mock('@quantus/components/MathField', () => ({ MathField: () => null }));
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

beforeAll(async () => {
  await loadEngineForTests();
});

describe('the plots of the book, worked out by the engine', () => {
  it('computes curves, points and lines at the params, and a y range that holds them', async () => {
    const plot = await computePlot(
      {
        x: { name: 'I', unit: 'A', range: '0..2' },
        curves: [{ y: 'r * x', label: 'ui-curve' }, { y: '1 / (x - 1)' }],
        series: [{ points: [[0.5, 20], [1.5, 75]] }],
        points: [{ at: [1, 'r'], label: 'operating-point' }],
        lines: [{ y: 'r' }, { x: 1.5 }],
      },
      { r: 47 },
    );
    expect(plot.xRange).toEqual([0, 2]);
    expect(plot.curves[0].points).toHaveLength(121);
    expect(plot.curves[0].points[120]).toEqual([2, 94]);
    expect(plot.curves[1].points.some(([, y]) => Number.isNaN(y))).toBe(true);
    expect(plot.points[0].at).toEqual([1, 47]);
    expect(plot.lines).toEqual([{ label: undefined, y: 47 }, { label: undefined, x: 1.5 }]);
    expect(plot.yRange[0]).toBeLessThan(-60);
    expect(plot.yRange[1]).toBeGreaterThan(94);
  });

  it('takes the y range written', async () => {
    const plot = await computePlot({ x: { name: 'x', range: '0..1' }, y: { name: 'y', range: '-1..1' }, curves: [{ y: 'x * 5' }] }, {});
    expect(plot.yRange).toEqual([-1, 1]);
  });
});

describe('the plot of a topic, drawn', () => {
  it('draws the curve, the marked point with its label and the legend', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
    Element.prototype.scrollIntoView = vi.fn();
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    await act(async () => root.render(<LessonList subject={exampleSubject()} game={false} tab="formulas" />));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
    const plot = host.querySelector('#topic-ohm [data-block="ui-plot"]')!;
    expect(plot.querySelector('path.learn-plot-curve')!.getAttribute('d')).toMatch(/^M48\.0,/);
    expect(plot.querySelector('circle.learn-plot-point')).not.toBeNull();
    expect(plot.querySelector('.learn-plot-label')!.textContent).toBe('operating point');
    expect(plot.querySelector('.learn-plot-legend')!.textContent).toContain('U over I');
    act(() => root.unmount());
    host.remove();
  });
});
