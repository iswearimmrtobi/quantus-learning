import type { Data } from '../format/lesson';
import { blockText, type BookScope } from './scope';

/**
 * A block diagram (spec/book.md § Blocks): boxes at the cells of a grid, arrows between them,
 * routed along the grid's lines: straight between neighbours in a row or column, else across to
 * the middle between their columns, along it, and on into the box. A signal is a thin arrow, an
 * energy flow a broad one.
 */

export interface DiagramSpec {
  boxes: { id: string; at: [number, number]; text: string }[];
  arrows?: { from: string; to: string; kind?: 'signal' | 'energy'; label?: string }[];
}

/** A cell's size and a box's inside it, drawing units. */
const CELL = { w: 160, h: 90 };
const BOX = { w: 124, h: 48 };
const MARGIN = 12;

interface Point {
  x: number;
  y: number;
}

/** The centre of the cell at `[column, row]`. */
const centre = ([column, row]: [number, number]): Point => ({ x: MARGIN + column * CELL.w + CELL.w / 2, y: MARGIN + row * CELL.h + CELL.h / 2 });

/** The path of an arrow from box `a` to box `b` (cells), on the boxes' edges, and where its label goes. */
export function route(a: [number, number], b: [number, number]): { points: Point[]; label: Point } {
  const [p, q] = [centre(a), centre(b)];
  if (a[1] === b[1]) {
    const dir = Math.sign(q.x - p.x) || 1;
    const points = [{ x: p.x + (dir * BOX.w) / 2, y: p.y }, { x: q.x - (dir * BOX.w) / 2, y: q.y }];
    return { points, label: { x: (points[0].x + points[1].x) / 2, y: p.y - 8 } };
  }
  if (a[0] === b[0]) {
    const dir = Math.sign(q.y - p.y);
    const points = [{ x: p.x, y: p.y + (dir * BOX.h) / 2 }, { x: q.x, y: q.y - (dir * BOX.h) / 2 }];
    return { points, label: { x: p.x + 8, y: (points[0].y + points[1].y) / 2 } };
  }
  // Out of the side facing the other box, across to the middle between the columns, along it, in.
  const dir = Math.sign(q.x - p.x);
  const middle = (p.x + q.x) / 2;
  const points = [{ x: p.x + (dir * BOX.w) / 2, y: p.y }, { x: middle, y: p.y }, { x: middle, y: q.y }, { x: q.x - (dir * BOX.w) / 2, y: q.y }];
  return { points, label: { x: middle + 6, y: (p.y + q.y) / 2 } };
}

/** A box's text on one line, or on two split at the space nearest its middle when long. */
export function lines(text: string): string[] {
  if (text.length <= 16 || !text.includes(' ')) return [text];
  const spaces = [...text.matchAll(/ /g)].map((m) => m.index!);
  const at = spaces.reduce((best, k) => (Math.abs(k - text.length / 2) < Math.abs(best - text.length / 2) ? k : best));
  return [text.slice(0, at), text.slice(at + 1)];
}

/** The diagram drawn, its texts in the scope's language. */
export function Diagram({ spec, scope }: { spec: DiagramSpec; scope: BookScope }) {
  const columns = Math.max(...spec.boxes.map((b) => b.at[0])) + 1;
  const rows = Math.max(...spec.boxes.map((b) => b.at[1])) + 1;
  const width = 2 * MARGIN + columns * CELL.w;
  const height = 2 * MARGIN + rows * CELL.h;
  const byId = new Map(spec.boxes.map((b) => [b.id, b]));
  const texts = spec.boxes.map((b) => blockText(scope, b.text));
  return (
    <figure className="learn-diagram">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={texts.join(', ')} style={{ maxWidth: width }}>
        <defs>
          {(['signal', 'energy'] as const).map((kind) => (
            <marker key={kind} id={`learn-diagram-${kind}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth={kind === 'energy' ? 4 : 7} markerHeight={kind === 'energy' ? 4 : 7} orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className={`learn-diagram-head ${kind}`} />
            </marker>
          ))}
        </defs>
        {(spec.arrows ?? []).map((arrow, k) => {
          const [from, to] = [byId.get(arrow.from), byId.get(arrow.to)];
          if (!from || !to) return null;
          const { points, label } = route(from.at, to.at);
          return (
            <g key={k} className={`learn-diagram-arrow ${arrow.kind ?? 'signal'}`}>
              <polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} markerEnd={`url(#learn-diagram-${arrow.kind ?? 'signal'})`} />
              {arrow.label && (
                <text x={label.x} y={label.y} textAnchor={from.at[1] === to.at[1] ? 'middle' : 'start'}>
                  {blockText(scope, arrow.label)}
                </text>
              )}
            </g>
          );
        })}
        {spec.boxes.map((box, k) => {
          const c = centre(box.at);
          return (
            <g key={box.id} className="learn-diagram-box">
              <rect x={c.x - BOX.w / 2} y={c.y - BOX.h / 2} width={BOX.w} height={BOX.h} rx={6} />
              <text x={c.x} y={c.y + 5} textAnchor="middle">
                {lines(texts[k]).map((line, i, all) => (
                  <tspan key={i} x={c.x} dy={i === 0 ? -(all.length - 1) * 8 : 16}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

export const DIAGRAM_BLOCKS = {
  diagram: (fields: Data, scope: BookScope) => <Diagram spec={fields as unknown as DiagramSpec} scope={scope} />,
};
