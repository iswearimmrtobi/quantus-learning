import { useEffect, useId, useState } from 'react';
import { Katex } from '@quantus/components/Katex';
import { PhasorDiagram, type Phasor } from '@quantus/components/PhasorDiagram';
import type { Data } from '../format/lesson';
import { ticks } from '../Graph';
import { unitTex } from '../interpreter/format';
import { bounds, evaluate, samples, type Params } from './evaluate';
import { WithSliders } from './interactive';
import { blockText, type BookScope } from './scope';

/**
 * The book's plots (spec/book.md § plot): curves over x computed by the engine at the params'
 * values, measured series, marked points and lines, a legend; a phasor diagram. (A Bode plot
 * waits for the engine: its analysis mode has no complex numbers.) The values of the params come from the block (`values`), so sliders can move them.
 */

interface Axis {
  name: string;
  unit?: string;
  range?: string;
}

export interface PlotSpec {
  x: Axis;
  y?: Axis;
  params?: Params;
  curves?: { y: string | number; label?: string }[];
  series?: { points: [number, number][]; label?: string }[];
  points?: { at: [string | number, string | number]; label?: string }[];
  lines?: ({ x: string | number; label?: string } | { y: string | number; label?: string })[];
}

/** A plot worked out: each curve's points (NaN where it has none), the points and lines, the y range. */
export interface Computed {
  xRange: [number, number];
  yRange: [number, number];
  curves: { points: [number, number][]; label?: string }[];
  series: { points: [number, number][]; label?: string }[];
  points: { at: [number, number]; label?: string }[];
  lines: { x?: number; y?: number; label?: string }[];
}

const SAMPLES = 121;

/** The y range the values need, a little wider, 0 included when near; the axis's own where it gives one. */
function yRangeOf(spec: PlotSpec, values: number[]): [number, number] {
  if (spec.y?.range) return bounds(spec.y.range, [0, 1]);
  const finite = values.filter(Number.isFinite);
  if (!finite.length) return [0, 1];
  let [min, max] = [Math.min(...finite), Math.max(...finite)];
  if (min > 0 && min < (max - min) * 0.5) min = 0;
  if (max < 0 && -max < (max - min) * 0.5) max = 0;
  if (min === max) [min, max] = [min - 1, max + 1];
  const pad = (max - min) * 0.06;
  return [min === 0 ? 0 : min - pad, max === 0 ? 0 : max + pad];
}

/** The plot of `spec` at the params' `values`, by the engine. */
export async function computePlot(spec: PlotSpec, values: Record<string, number>): Promise<Computed> {
  const xRange = bounds(spec.x.range, [0, 1]);
  const xs = samples(xRange[0], xRange[1], SAMPLES);
  const curves = await Promise.all(
    (spec.curves ?? []).map(async (curve) => ({ label: curve.label, points: await Promise.all(xs.map(async (x): Promise<[number, number]> => [x, await evaluate(curve.y, { ...values, x })])) })),
  );
  const points = await Promise.all((spec.points ?? []).map(async (p) => ({ label: p.label, at: [await evaluate(p.at[0], values), await evaluate(p.at[1], values)] as [number, number] })));
  const lines = await Promise.all((spec.lines ?? []).map(async (l) => ('x' in l ? { label: l.label, x: await evaluate(l.x, values) } : { label: l.label, y: await evaluate(l.y, values) })));
  const series = spec.series ?? [];
  const ys = [...curves.flatMap((c) => c.points.map((p) => p[1])), ...series.flatMap((s) => s.points.map((p) => p[1])), ...points.map((p) => p.at[1]), ...lines.flatMap((l) => (l.y === undefined ? [] : [l.y]))];
  return { xRange, yRange: yRangeOf(spec, ys), curves, series, points, lines };
}

/** What an effect works out, anew when `key` changes; null until it is there. */
export function useWorkedOut<T>(work: () => Promise<T>, key: string): T | null {
  const [result, setResult] = useState<T | null>(null);
  useEffect(() => {
    let current = true;
    void work().then((value) => current && setResult(value));
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return result;
}

const SIZE = { width: 460, height: 280 };
const PAD = { left: 48, right: 14, top: 12, bottom: 30 };

/** An axis's title: its symbol in its unit. */
const axisTitle = (axis: Axis | undefined) => (axis ? `${axis.name}${axis.unit ? ` \\text{ in } ${unitTex(axis.unit)}` : ''}` : '');

const tickText = (v: number, language: string) => (language === 'de' ? String(v).replace('.', ',') : String(v));

/** A plot block: its curves, series, points and lines on a grid, with a legend. */
export function PlotFigure({ spec, values, scope }: { spec: PlotSpec; values: Record<string, number>; scope: BookScope }) {
  const computed = useWorkedOut(() => computePlot(spec, values), JSON.stringify([spec, values]));
  const clip = `clip${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { width, height } = SIZE;
  const label = (key?: string) => (key ? blockText(scope, key) : undefined);
  if (!computed) return <div className="learn-plot learn-plot-pending" style={{ aspectRatio: `${width} / ${height}` }} />;
  const { xRange: [x0, x1], yRange: [y0, y1] } = computed;
  const sx = (v: number) => PAD.left + ((v - x0) / (x1 - x0)) * (width - PAD.left - PAD.right);
  const sy = (v: number) => height - PAD.bottom - ((v - y0) / (y1 - y0)) * (height - PAD.top - PAD.bottom);
  const inside = (y: number) => Number.isFinite(y) && y >= y0 - (y1 - y0) && y <= y1 + (y1 - y0);
  const path = (points: [number, number][]) => {
    let d = '';
    let pen = false;
    for (const [x, y] of points) {
      if (!inside(y)) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`;
      pen = true;
    }
    return d;
  };
  const legend = [
    ...computed.curves.map((c, k) => ({ text: label(c.label), className: `learn-plot-c${k % 5}`, mark: 'line' as const })),
    ...computed.series.map((s, k) => ({ text: label(s.label), className: `learn-plot-c${(computed.curves.length + k) % 5}`, mark: 'dot' as const })),
  ].filter((entry) => entry.text);
  const title = [...legend.map((e) => e.text), ...computed.points.map((p) => label(p.label))].filter(Boolean).join(', ');
  return (
    <figure className="learn-plot">
      <figcaption className="learn-graph-y">
        <Katex latex={axisTitle(spec.y)} />
      </figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title || spec.y?.name || spec.x.name}>
        <defs>
          <clipPath id={clip}>
            <rect x={PAD.left} y={PAD.top} width={width - PAD.left - PAD.right} height={height - PAD.top - PAD.bottom} />
          </clipPath>
        </defs>
        {ticks(x0, x1, 6).map((v) => (
          <g key={`x${v}`}>
            <line className="learn-graph-grid" x1={sx(v)} x2={sx(v)} y1={PAD.top} y2={height - PAD.bottom} />
            <text className="learn-graph-tick" x={sx(v)} y={height - PAD.bottom + 16} textAnchor="middle">
              {tickText(v, scope.language)}
            </text>
          </g>
        ))}
        {ticks(y0, y1, 5).map((v) => (
          <g key={`y${v}`}>
            <line className="learn-graph-grid" x1={PAD.left} x2={width - PAD.right} y1={sy(v)} y2={sy(v)} />
            <text className="learn-graph-tick" x={PAD.left - 6} y={sy(v) + 4} textAnchor="end">
              {tickText(v, scope.language)}
            </text>
          </g>
        ))}
        <line className="learn-graph-axis" x1={PAD.left} x2={width - PAD.right} y1={sy(Math.max(y0, Math.min(y1, 0)))} y2={sy(Math.max(y0, Math.min(y1, 0)))} />
        <line className="learn-graph-axis" x1={sx(Math.max(x0, Math.min(x1, 0)))} x2={sx(Math.max(x0, Math.min(x1, 0)))} y1={PAD.top} y2={height - PAD.bottom} />
        <g clipPath={`url(#${clip})`}>
          {computed.lines.map((l, k) =>
            l.x !== undefined && Number.isFinite(l.x) ? (
              <line key={`l${k}`} className="learn-plot-line" x1={sx(l.x)} x2={sx(l.x)} y1={PAD.top} y2={height - PAD.bottom} />
            ) : l.y !== undefined && Number.isFinite(l.y) ? (
              <line key={`l${k}`} className="learn-plot-line" x1={PAD.left} x2={width - PAD.right} y1={sy(l.y)} y2={sy(l.y)} />
            ) : null,
          )}
          {computed.curves.map((c, k) => (
            <path key={`c${k}`} className={`learn-plot-curve learn-plot-c${k % 5}`} d={path(c.points)} />
          ))}
          {computed.series.map((s, k) => (
            <g key={`s${k}`} className={`learn-plot-series learn-plot-c${(computed.curves.length + k) % 5}`}>
              <path d={path(s.points)} />
              {s.points.map(([x, y], i) => (
                <circle key={i} cx={sx(x)} cy={sy(y)} r={3.5} />
              ))}
            </g>
          ))}
          {computed.points.map((p, k) =>
            p.at.every(Number.isFinite) ? <circle key={`p${k}`} className="learn-plot-point" cx={sx(p.at[0])} cy={sy(p.at[1])} r={5} /> : null,
          )}
        </g>
        {computed.points.map((p, k) =>
          p.label && p.at.every(Number.isFinite) ? (
            <text key={`pt${k}`} className="learn-plot-label" x={sx(p.at[0]) + 8} y={sy(p.at[1]) - 8}>
              {label(p.label)}
            </text>
          ) : null,
        )}
        {computed.lines.map((l, k) =>
          l.label ? (
            <text key={`lt${k}`} className="learn-plot-label" x={l.x !== undefined ? sx(l.x) + 4 : width - PAD.right - 4} y={l.y !== undefined ? sy(l.y) - 4 : PAD.top + 12} textAnchor={l.x !== undefined ? 'start' : 'end'}>
              {label(l.label)}
            </text>
          ) : null,
        )}
      </svg>
      <figcaption className="learn-graph-x">
        <Katex latex={axisTitle(spec.x)} />
      </figcaption>
      {legend.length > 0 && (
        <ul className="learn-plot-legend">
          {legend.map((entry, k) => (
            <li key={k} className={entry.className}>
              <span className={`learn-plot-key ${entry.mark}`} aria-hidden="true" /> {entry.text}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

/** A phasor's label as LaTeX: the text's `$…$` where it has some, else the text. */
const labelTex = (text: string) => (/^\$[^$]+\$$/.test(text.trim()) ? text.trim().slice(1, -1) : `\\text{${text.replace(/[\\{}$%#&_^~]/g, (c) => `\\${c}`)}}`);

/** A phasor diagram: each phasor's magnitude and angle (degrees) expressions at the params' values. */
export function PhasorFigure({ spec, values, scope }: { spec: { phasors: { label?: string; magnitude: string | number; angle: string | number }[] }; values: Record<string, number>; scope: BookScope }) {
  const phasors = useWorkedOut<Phasor[]>(
    () =>
      Promise.all(
        spec.phasors.map(async (p, k) => ({
          label: p.label ? labelTex(blockText(scope, p.label)) : `\\underline{X}_{${k + 1}}`,
          magnitude: Math.max(0, await evaluate(p.magnitude, values)),
          degrees: await evaluate(p.angle, values),
          kind: 'voltage' as const,
        })),
      ),
    JSON.stringify([spec, values]),
  );
  return <div className="learn-phasor">{phasors && phasors.every((p) => Number.isFinite(p.magnitude) && Number.isFinite(p.degrees)) ? <PhasorDiagram phasors={phasors} height={260} /> : null}</div>;
}

/** The figures of plots as blocks, their params on sliders where they have one. */
export const PLOT_BLOCKS = {
  plot: (fields: Data, scope: BookScope) => (
    <WithSliders params={fields.params as Params} scope={scope}>
      {(values) => <PlotFigure spec={fields as unknown as PlotSpec} values={values} scope={scope} />}
    </WithSliders>
  ),
  phasor: (fields: Data, scope: BookScope) => (
    <WithSliders params={fields.params as Params} scope={scope}>
      {(values) => <PhasorFigure spec={fields as unknown as Parameters<typeof PhasorFigure>[0]['spec']} values={values} scope={scope} />}
    </WithSliders>
  ),
};
