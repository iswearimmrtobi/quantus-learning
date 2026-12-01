import { useEffect, useRef, useState } from 'react';
import { api, type Segment } from '@quantus/api';
import { Katex } from '@quantus/components/Katex';
import { useT } from '@quantus/i18n';
import { curveAt } from './check';
import type { Plot } from './worksheet/model';

interface Props {
  plot: Plot;
  /** Its name for a screen reader. */
  label: string;
  /** A dot on the curve at this x, such as where a slider stands. */
  marker?: number;
  /** A20 sketching: a point at each x, dragged up and down; its y as typed into the answer. */
  points?: { xs: number[]; ys: number[]; onChange(k: number, y: number): void; wrong?: string[]; disabled?: boolean };
  /** Without the curve, as for a sketch still to be drawn. */
  hidden?: boolean;
  /** Small, as a picture among options. */
  small?: boolean;
}

const SIZE = { width: 420, height: 260 };
const SMALL = { width: 200, height: 120 };
/** Room for the tick labels left and below. */
const PAD = { left: 44, right: 12, top: 12, bottom: 28 };
const SAMPLES = 160;

/** About `count` round ticks between `min` and `max`: 1, 2 or 5 times a power of ten apart. */
export function ticks(min: number, max: number, count = 5): number[] {
  const raw = (max - min) / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((f) => f * magnitude).find((s) => s >= raw * 0.999) ?? 10 * magnitude;
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-9; v += step) out.push(Number(v.toPrecision(10)));
  return out;
}

/** A tick's number, with the decimal comma in German. */
const tickText = (v: number, language: string) => (language === 'de' ? String(v).replace('.', ',') : String(v));

/**
 * A graph of a function, sampled by the engine as the analysis mode samples it: grid, axes with
 * round ticks and the names of the quantities with their units, the curve; a dot where a slider
 * stands, or points to drag for a sketch.
 */
export function Graph({ plot, label, marker, points, hidden, small }: Props) {
  const { width, height } = small ? SMALL : SIZE;
  const pad = small ? { left: 6, right: 6, top: 6, bottom: 6 } : PAD;
  const [segments, setSegments] = useState<Segment[]>([]);
  const [dot, setDot] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef<number | null>(null);
  const { language } = useT();
  const { x, y } = plot;

  useEffect(() => {
    if (hidden) return;
    let current = true;
    api
      .sampleFunction(plot.latex, { xMin: x.min, xMax: x.max, yMin: y.min, yMax: y.max }, SAMPLES)
      .then((sampled) => current && setSegments(sampled.segments))
      .catch(() => current && setSegments([]));
    return () => {
      current = false;
    };
  }, [plot.latex, x.min, x.max, y.min, y.max, hidden]);

  useEffect(() => {
    if (marker === undefined) return setDot(null);
    let current = true;
    void curveAt(plot.latex, [marker]).then((ys) => current && setDot(ys?.[0] ?? null));
    return () => {
      current = false;
    };
  }, [plot.latex, marker]);

  const sx = (v: number) => pad.left + ((v - x.min) / (x.max - x.min)) * (width - pad.left - pad.right);
  const sy = (v: number) => height - pad.bottom - ((v - y.min) / (y.max - y.min)) * (height - pad.top - pad.bottom);
  const fromScreen = (screenY: number) => y.min + ((height - pad.bottom - screenY) / (height - pad.top - pad.bottom)) * (y.max - y.min);
  const clampY = (v: number) => Math.min(y.max, Math.max(y.min, v));
  const path = segments.map((segment) => segment.map(([px, py], k) => `${k ? 'L' : 'M'}${sx(px).toFixed(1)},${sy(py).toFixed(1)}`).join('')).join('');

  /** The y the pointer is at, in the axis's units, rounded to a hundredth of its range. */
  const yAt = (event: React.PointerEvent) => {
    const box = svg.current!.getBoundingClientRect();
    const v = clampY(fromScreen(((event.clientY - box.top) / box.height) * height));
    const step = (y.max - y.min) / 100;
    return Number((Math.round(v / step) * step).toPrecision(6));
  };

  const xTicks = ticks(x.min, x.max, small ? 3 : 6);
  const yTicks = ticks(y.min, y.max, small ? 3 : 5);
  return (
    <figure className={small ? 'learn-graph small' : 'learn-graph'}>
      {!small && (
        <figcaption className="learn-graph-y">
          <Katex latex={`${y.symbol} \\text{ in } \\mathrm{${y.unit}}`} />
        </figcaption>
      )}
      <svg
        ref={svg}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={label}
        onPointerMove={(e) => {
          if (dragging.current === null || !points) return;
          points.onChange(dragging.current, yAt(e));
        }}
        onPointerUp={() => (dragging.current = null)}
        onPointerLeave={() => (dragging.current = null)}
      >
        {!small &&
          xTicks.map((v) => (
            <g key={`x${v}`}>
              <line className="learn-graph-grid" x1={sx(v)} x2={sx(v)} y1={pad.top} y2={height - pad.bottom} />
              <text className="learn-graph-tick" x={sx(v)} y={height - pad.bottom + 16} textAnchor="middle">
                {tickText(v, language)}
              </text>
            </g>
          ))}
        {!small &&
          yTicks.map((v) => (
            <g key={`y${v}`}>
              <line className="learn-graph-grid" x1={pad.left} x2={width - pad.right} y1={sy(v)} y2={sy(v)} />
              <text className="learn-graph-tick" x={pad.left - 6} y={sy(v) + 4} textAnchor="end">
                {tickText(v, language)}
              </text>
            </g>
          ))}
        <line className="learn-graph-axis" x1={pad.left} x2={width - pad.right} y1={sy(Math.max(y.min, Math.min(y.max, 0)))} y2={sy(Math.max(y.min, Math.min(y.max, 0)))} />
        <line className="learn-graph-axis" x1={sx(Math.max(x.min, Math.min(x.max, 0)))} x2={sx(Math.max(x.min, Math.min(x.max, 0)))} y1={pad.top} y2={height - pad.bottom} />
        {!hidden && <path className="learn-graph-curve" d={path} />}
        {marker !== undefined && dot !== null && Number.isFinite(dot) && <circle className="learn-graph-marker" cx={sx(marker)} cy={sy(clampY(dot))} r={5} />}
        {points && (
          <>
            <path className="learn-graph-sketch" d={points.xs.map((px, k) => `${k ? 'L' : 'M'}${sx(px)},${sy(points.ys[k])}`).join('')} />
            {points.xs.map((px, k) => (
              <circle
                key={k}
                className={points.wrong?.includes(String(k)) ? 'learn-graph-handle wrong' : 'learn-graph-handle'}
                cx={sx(px)}
                cy={sy(points.ys[k])}
                r={9}
                tabIndex={points.disabled ? -1 : 0}
                role="slider"
                aria-label={`${x.symbol} = ${px}`}
                aria-valuenow={points.ys[k]}
                aria-valuemin={y.min}
                aria-valuemax={y.max}
                onPointerDown={(e) => {
                  if (points.disabled) return;
                  dragging.current = k;
                  (e.target as Element).setPointerCapture?.(e.pointerId);
                }}
                onKeyDown={(e) => {
                  if (points.disabled) return;
                  const step = (y.max - y.min) / 50;
                  if (e.key === 'ArrowUp') points.onChange(k, Number(clampY(points.ys[k] + step).toPrecision(6)));
                  if (e.key === 'ArrowDown') points.onChange(k, Number(clampY(points.ys[k] - step).toPrecision(6)));
                }}
              />
            ))}
          </>
        )}
      </svg>
      {!small && (
        <figcaption className="learn-graph-x">
          <Katex latex={`${x.symbol} \\text{ in } \\mathrm{${x.unit}}`} />
        </figcaption>
      )}
    </figure>
  );
}
