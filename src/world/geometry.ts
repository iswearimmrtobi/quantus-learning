/** A point of the world, in world units (about a pixel at zoom 1). */
export interface Point {
  x: number;
  y: number;
}

/** A box of the world: its top left corner and its size. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Math.hypot is several times slower than the square root, and the layout measures millions of distances.
export const distance = (a: Point, b: Point) => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
};
export const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Rounds a coordinate for an SVG path: a tenth of a unit is fine enough. */
export const r1 = (n: number) => Math.round(n * 10) / 10;

/** The length of a polyline. */
export const polylineLength = (points: Point[]) => points.slice(1).reduce((sum, p, i) => sum + distance(points[i], p), 0);

/** The point `at` units along a polyline (its end beyond it). */
export function pointAlong(points: Point[], at: number): Point {
  let left = at;
  for (let i = 1; i < points.length; i++) {
    const step = distance(points[i - 1], points[i]);
    if (left <= step) return step ? lerp(points[i - 1], points[i], left / step) : points[i];
    left -= step;
  }
  return points[points.length - 1];
}

/** A polyline as points about `step` units apart along it, its ends kept. */
export function resample(points: Point[], step: number): Point[] {
  const length = polylineLength(points);
  const n = Math.max(1, Math.round(length / step));
  return Array.from({ length: n + 1 }, (_, k) => pointAlong(points, (length * k) / n));
}

/** The distance from `p` to the segment `a`–`b`. */
/** Whether `p` is nearer than `limit` to the segment from `a` to `b`. */
export function nearSegment(p: Point, a: Point, b: Point, limit: number): boolean {
  if (p.x < Math.min(a.x, b.x) - limit || p.x > Math.max(a.x, b.x) + limit || p.y < Math.min(a.y, b.y) - limit || p.y > Math.max(a.y, b.y) + limit) return false;
  return segmentDistance(p, a, b) < limit;
}

export function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length2 = dx * dx + dy * dy;
  const t = length2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2)) : 0;
  const ex = p.x - a.x - t * dx;
  const ey = p.y - a.y - t * dy;
  return Math.sqrt(ex * ex + ey * ey);
}

/**
 * A smooth curve through `points` (Catmull-Rom, as cubic Béziers): the SVG path and the curve
 * sampled about every `step` units.
 */
export function smoothCurve(points: Point[], step = 8): { d: string; samples: Point[] } {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  let d = `M${r1(points[0].x)},${r1(points[0].y)}`;
  const dense: Point[] = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${r1(c1.x)},${r1(c1.y)} ${r1(c2.x)},${r1(c2.y)} ${r1(p2.x)},${r1(p2.y)}`;
    for (let k = 1; k <= 16; k++) {
      const t = k / 16;
      const s = 1 - t;
      dense.push({
        x: s * s * s * p1.x + 3 * s * s * t * c1.x + 3 * s * t * t * c2.x + t * t * t * p2.x,
        y: s * s * s * p1.y + 3 * s * s * t * c1.y + 3 * s * t * t * c2.y + t * t * t * p2.y,
      });
    }
  }
  return { d, samples: resample(dense, step) };
}

/** A polyline as an SVG path. */
export const linePath = (points: Point[], closed = false) =>
  points.map((p, i) => `${i ? 'L' : 'M'}${r1(p.x)},${r1(p.y)}`).join('') + (closed ? 'Z' : '');

/** A closed ring made rounder: each corner cut off (Chaikin), `rounds` times. */
export function chaikin(ring: Point[], rounds = 2): Point[] {
  let points = ring;
  for (let round = 0; round < rounds; round++)
    points = points.flatMap((p, i) => {
      const q = points[(i + 1) % points.length];
      return [lerp(p, q, 0.25), lerp(p, q, 0.75)];
    });
  return points;
}

/** The box around `points`, grown by `margin` on every side. */
export function boxAround(points: Point[], margin: number): Box {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs) - margin;
  const y = Math.min(...ys) - margin;
  return { x, y, width: Math.max(...xs) + margin - x, height: Math.max(...ys) + margin - y };
}

/**
 * The outlines where `field` crosses `level` on a grid of `cell` units over `box` (marching
 * squares), as closed rings. The field must be below `level` all round the box's edge.
 */
export function contours(field: (x: number, y: number) => number, box: Box, cell: number, level: number): Point[][] {
  const columns = Math.ceil(box.width / cell) + 1;
  const rows = Math.ceil(box.height / cell) + 1;
  const values = new Float64Array(columns * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) values[j * columns + i] = field(box.x + i * cell, box.y + j * cell);
  return contoursOfGrid(values, columns, rows, box, cell, level);
}

/** As `contours`, on values already sampled: `values[j * columns + i]` at the grid's point i, j. */
export function contoursOfGrid(values: ArrayLike<number>, columns: number, rows: number, box: Box, cell: number, level: number): Point[][] {
  const value = (i: number, j: number) => (i <= 0 || j <= 0 || i >= columns - 1 || j >= rows - 1 ? -Infinity : values[j * columns + i]);
  // Where the outline crosses each edge of the grid, keyed by the edge.
  const point = (key: string): Point => {
    const [kind, si, sj] = key.split(':');
    const i = Number(si);
    const j = Number(sj);
    const a = value(i, j);
    const b = kind === 'h' ? value(i + 1, j) : value(i, j + 1);
    const t = Number.isFinite(a) && Number.isFinite(b) && a !== b ? (level - a) / (b - a) : 0.5;
    return kind === 'h' ? { x: box.x + (i + t) * cell, y: box.y + j * cell } : { x: box.x + i * cell, y: box.y + (j + t) * cell };
  };
  // Each cell's segments run from edge to edge, inside (above the level) on their right (y down).
  const next = new Map<string, string>();
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < columns - 1; i++) {
      const top = `h:${i}:${j}`;
      const bottom = `h:${i}:${j + 1}`;
      const left = `v:${i}:${j}`;
      const right = `v:${i + 1}:${j}`;
      const tl = value(i, j) > level ? 1 : 0;
      const tr = value(i + 1, j) > level ? 2 : 0;
      const br = value(i + 1, j + 1) > level ? 4 : 0;
      const bl = value(i, j + 1) > level ? 8 : 0;
      const centre = (value(i, j) + value(i + 1, j) + value(i + 1, j + 1) + value(i, j + 1)) / 4 > level;
      const link = (from: string, to: string) => next.set(from, to);
      switch (tl | tr | br | bl) {
        case 1: link(top, left); break;
        case 2: link(right, top); break;
        case 3: link(right, left); break;
        case 4: link(bottom, right); break;
        case 5: if (centre) { link(top, right); link(bottom, left); } else { link(top, left); link(bottom, right); } break;
        case 6: link(bottom, top); break;
        case 7: link(bottom, left); break;
        case 8: link(left, bottom); break;
        case 9: link(top, bottom); break;
        case 10: if (centre) { link(left, top); link(right, bottom); } else { link(right, top); link(left, bottom); } break;
        case 11: link(right, bottom); break;
        case 12: link(left, right); break;
        case 13: link(top, right); break;
        case 14: link(left, top); break;
      }
    }
  const rings: Point[][] = [];
  const seen = new Set<string>();
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const ring: Point[] = [];
    let key: string | undefined = start;
    while (key && !seen.has(key)) {
      seen.add(key);
      ring.push(point(key));
      key = next.get(key);
    }
    if (ring.length >= 3) rings.push(ring);
  }
  return rings;
}

/** The area of a ring, positive or negative with its turning. */
export const ringArea = (ring: Point[]) => ring.reduce((sum, p, i) => {
  const q = ring[(i + 1) % ring.length];
  return sum + p.x * q.y - q.x * p.y;
}, 0) / 2;

/** Where the segments `a`–`b` and `c`–`d` cross, or null if they do not. */
export function segmentsCross(a: Point, b: Point, c: Point, d: Point): Point | null {
  // Apart in x or in y: they cannot cross (most pairs on a map, and far cheaper to see).
  if (Math.max(a.x, b.x) < Math.min(c.x, d.x) || Math.max(c.x, d.x) < Math.min(a.x, b.x)) return null;
  if (Math.max(a.y, b.y) < Math.min(c.y, d.y) || Math.max(c.y, d.y) < Math.min(a.y, b.y)) return null;
  const r = { x: b.x - a.x, y: b.y - a.y };
  const s = { x: d.x - c.x, y: d.y - c.y };
  const denominator = r.x * s.y - r.y * s.x;
  if (Math.abs(denominator) < 1e-9) return null;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / denominator;
  const u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / denominator;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + r.x * t, y: a.y + r.y * t } : null;
}

/** Where two polylines cross (a point per crossing, at least `near` apart), apart from within `near` of any of `except`. */
export function polylineCrossings(a: Point[], b: Point[], except: Point[] = [], near = 0): Point[] {
  const bounds = (points: Point[]) => {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const p of points) {
      if (p.x < x0) x0 = p.x;
      if (p.x > x1) x1 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.y > y1) y1 = p.y;
    }
    return { x0, y0, x1, y1 };
  };
  const [ba, bb] = [bounds(a), bounds(b)];
  if (ba.x1 < bb.x0 || bb.x1 < ba.x0 || ba.y1 < bb.y0 || bb.y1 < ba.y0) return [];
  const found: Point[] = [];
  for (let i = 1; i < a.length; i++) {
    const [p, q] = [a[i - 1], a[i]];
    // A piece of `a` beside all of `b` crosses none of it.
    if (Math.max(p.x, q.x) < bb.x0 || Math.min(p.x, q.x) > bb.x1 || Math.max(p.y, q.y) < bb.y0 || Math.min(p.y, q.y) > bb.y1) continue;
    for (let j = 1; j < b.length; j++) {
      const at = segmentsCross(p, q, b[j - 1], b[j]);
      if (at && except.every((s) => distance(s, at) > near) && found.every((f) => distance(f, at) > near)) found.push(at);
    }
  }
  return found;
}
