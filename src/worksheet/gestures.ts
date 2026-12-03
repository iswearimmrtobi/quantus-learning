import type { LearnerArrow } from '@quantus/api';
import { PALETTE } from '@quantus/circuit/CircuitEditor';
import { circuitKit } from '@quantus/circuit/kit';
import { terminals, type EditorElement, type Point } from '@quantus/circuit/model';
import type { Frame } from '@quantus/schematic/frames';
import { pointKey, wirePoints } from '@quantus/schematic/geometry';
import { centreOf, distanceToLoop, mergeFaces } from '@quantus/schematic/loops';
import { facesOf, inPolygon, tapTarget, type TapKind } from '@quantus/schematic/taps';
import { markKey, toggleJunction, type Drawing, type DrawnLoop, type Span } from './drawing';

/**
 * What a stroke drawn on the figure with a tool does to the learner's marks: a drag along a part
 * places its arrow the way it was drawn, a drag between two points a voltage between them, a
 * circle in a mesh its loop, a circle round several meshes the loop round them all; a click on a
 * mark takes it away again.
 */

/** The marks the figure's tools draw, and the eraser that takes them away. */
export type Tool = 'current' | 'voltage' | 'junction' | 'loop' | 'erase';

const kit = circuitKit(PALETTE);
const pinsOf = (element: EditorElement) => Object.values(terminals(element)) as Point[];
const kinds = (...list: TapKind[]) => new Set<TapKind>(list);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const same = (a: Point, b: Point) => pointKey(a) === pointKey(b);

/** The path an element runs along from its terminal `a` to `b`. */
function pathOf(element: EditorElement): Point[] {
  if (element.kind === 'wire') return wirePoints(element);
  const ends = terminals(element);
  return ends.a && ends.b ? [ends.a, ends.b] : [];
}

/** How far along `path` the point nearest `p` lies. */
function lengthAlong(path: Point[], p: Point): number {
  let best = Infinity;
  let at = 0;
  let walked = 0;
  for (let k = 1; k < path.length; k++) {
    const [a, b] = [path[k - 1], path[k]];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const length = Math.hypot(dx, dy);
    const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (length * length))) : 0;
    const d = distance({ x: a.x + t * dx, y: a.y + t * dy }, p);
    if (d < best) [best, at] = [d, walked + t * length];
    walked += length;
  }
  return at;
}

/** Whether a drag from `from` to `to` runs along the element from its terminal `a` to `b`. */
export function drawnForward(element: EditorElement, from: Point, to: Point): boolean {
  const path = pathOf(element);
  const step = lengthAlong(path, to) - lengthAlong(path, from);
  if (Math.abs(step) > 1e-6) return step > 0;
  // Ending off the element: the direction of the drag against the element's.
  const [a, b] = [path[0], path[path.length - 1]];
  return (to.x - from.x) * (b.x - a.x) + (to.y - from.y) * (b.y - a.y) >= 0;
}

/** Twice the signed area a stroke encloses, closed; positive turns clockwise on the screen (y down). */
function turn(stroke: Point[]): number {
  return stroke.reduce((sum, p, k) => {
    const q = stroke[(k + 1) % stroke.length];
    return sum + p.x * q.y - q.x * p.y;
  }, 0);
}

const withArrow = (arrows: LearnerArrow[], id: string, forward: boolean) =>
  arrows.some((a) => a.id === id) ? arrows.map((a) => (a.id === id ? { id, forward } : a)) : [...arrows, { id, forward }];
const sameMembers = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

/** A stroke's effect: the new drawing, and the key of the mark it changed. */
export interface Stroked {
  drawing: Drawing;
  key: string;
}

/**
 * The drawing after `stroke` (drawing units, as the pointer went) with `tool`; null when it
 * changes nothing. `radius` is how near a point must come to what it means, in drawing units; a
 * stroke that stays within it is a click.
 */
export function applyStroke(tool: Tool, stroke: Point[], radius: number, elements: EditorElement[], frames: Frame[], drawing: Drawing, spanOf: (frame: Frame) => Span | null): Stroked | null {
  if (!stroke.length) return null;
  const start = stroke[0];
  const end = stroke[stroke.length - 1];
  const click = stroke.every((p) => distance(p, start) <= radius);
  const at = (p: Point, ...wanted: TapKind[]) => tapTarget(kit, elements, [], p, radius, kinds(...wanted));

  switch (tool) {
    case 'current': {
      const hit = at(start, 'part', 'wire');
      if (!hit || (hit.kind !== 'part' && hit.kind !== 'wire')) return null;
      const id = hit.element.id;
      const key = markKey.current(id);
      if (click) {
        if (!drawing.currents.some((a) => a.id === id)) return null;
        return { drawing: { ...drawing, currents: drawing.currents.filter((a) => a.id !== id) }, key };
      }
      return { drawing: { ...drawing, currents: withArrow(drawing.currents, id, drawnForward(hit.element, start, end)) }, key };
    }

    case 'voltage': {
      const from = at(start, 'node');
      if (click) {
        // A voltage between two points ends here, or one sits on the part here.
        if (from?.kind === 'node') {
          const span = drawing.spans.find((s) => same(s.from, from.point) || same(s.to, from.point));
          if (span) return { drawing: { ...drawing, spans: drawing.spans.filter((s) => s !== span) }, key: markKey.span(span) };
        }
        const hit = at(start, 'part');
        if (hit?.kind !== 'part' || !drawing.voltages.some((a) => a.id === hit.element.id)) return null;
        const id = hit.element.id;
        return { drawing: { ...drawing, voltages: drawing.voltages.filter((a) => a.id !== id) }, key: markKey.voltage(id) };
      }
      const to = at(end, 'node');
      if (from?.kind === 'node' && to?.kind === 'node' && !same(from.point, to.point)) {
        // Across the two pins of one part: that part's voltage.
        const across = elements.find((e) => {
          if (e.kind === 'wire') return false;
          const { a, b } = terminals(e);
          return a && b && ((same(a, from.point) && same(b, to.point)) || (same(b, from.point) && same(a, to.point)));
        });
        if (across) {
          const forward = same(terminals(across).a!, from.point);
          return { drawing: { ...drawing, voltages: withArrow(drawing.voltages, across.id, forward) }, key: markKey.voltage(across.id) };
        }
        const pair = (s: { from: Point; to: Point }) => (same(s.from, from.point) && same(s.to, to.point)) || (same(s.from, to.point) && same(s.to, from.point));
        const known = drawing.spans.find(pair);
        const framed = frames.map(spanOf).find((s): s is Span => !!s && pair(s));
        const name = known?.name ?? framed?.name ?? nextSpanName(drawing.spans);
        const span: Span = { from: from.point, to: to.point, name };
        const spans = known ? drawing.spans.map((s) => (s === known ? span : s)) : [...drawing.spans, span];
        return { drawing: { ...drawing, spans }, key: markKey.span(span) };
      }
      // Along a part's body.
      const hit = at(start, 'part');
      if (hit?.kind !== 'part') return null;
      const id = hit.element.id;
      return { drawing: { ...drawing, voltages: withArrow(drawing.voltages, id, drawnForward(hit.element, start, end)) }, key: markKey.voltage(id) };
    }

    case 'junction': {
      const hit = at(start, 'node');
      if (hit?.kind !== 'node') return null;
      return { drawing: { ...drawing, junctions: toggleJunction(drawing.junctions, hit.point) }, key: markKey.junction(hit.point) };
    }

    case 'erase':
      return null;

    case 'loop': {
      const faces = facesOf(elements, pinsOf);
      const middle = { x: stroke.reduce((s, p) => s + p.x, 0) / stroke.length, y: stroke.reduce((s, p) => s + p.y, 0) / stroke.length };
      // A circle round the middles of several meshes takes them together: the loop round them all.
      const around = click ? [] : faces.filter((f) => inPolygon(stroke, centreOf(f.polygon)));
      const outer = around.length > 1 ? mergeFaces(around) : null;
      const face = outer ?? faces.find((f) => inPolygon(f.polygon, click ? start : middle)) ?? faces.find((f) => inPolygon(f.polygon, start));
      if (!face) return null;
      const there = drawing.loops.find((l) => sameMembers(l.members, face.members));
      if (click) {
        if (!there) return null;
        return { drawing: { ...drawing, loops: drawing.loops.filter((l) => l !== there) }, key: markKey.loop(there) };
      }
      const area = turn(stroke);
      if (Math.abs(area) < radius * radius) return null;
      const loop: DrawnLoop = { members: face.members, clockwise: area > 0, at: centreOf(face.polygon) };
      const loops = there ? drawing.loops.map((l) => (l === there ? loop : l)) : [...drawing.loops, loop];
      return { drawing: { ...drawing, loops }, key: markKey.loop(loop) };
    }
  }
}

/** The first of U_{a}, U_{b}, … no voltage between two points has yet. */
function nextSpanName(spans: Span[]): string {
  for (let k = 0; ; k++) {
    const name = `U_{${String.fromCharCode(97 + k)}}`;
    if (!spans.some((s) => s.name === name)) return name;
  }
}

/** The marks as the figure lays them out (`layMarks`), as far as finding one under the pointer needs. */
export interface MarkPlaces {
  currents: { key: string; from: Point; to: Point }[];
  voltages: { key: string; from: Point; to: Point }[];
  spans: { key: string; from: Point; to: Point }[];
  junctions: { key: string; point: Point }[];
  /** A loop along its mesh has the corners of its line, `shape.outline`; else it is a round arrow at `at`. */
  loops: { key: string; at: Point; shape?: { outline: Point[] } | null }[];
}

/** How far `p` lies from the segment a–b. */
function toSegment(a: Point, b: Point, p: Point): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0;
  return distance({ x: a.x + t * dx, y: a.y + t * dy }, p);
}

/** The key of the drawn mark nearest `p` within `radius`, a loop's whole line (or circle) counting; null if none. */
export function markAt(places: MarkPlaces, p: Point, radius: number, loopRadius: number): string | null {
  let best: string | null = null;
  let nearest = Infinity;
  const consider = (key: string, d: number) => d <= radius && d < nearest && ((best = key), (nearest = d));
  for (const m of [...places.currents, ...places.voltages, ...places.spans]) consider(m.key, toSegment(m.from, m.to, p));
  for (const m of places.junctions) consider(m.key, distance(m.point, p));
  for (const m of places.loops) consider(m.key, m.shape ? distanceToLoop(m.shape.outline, p) : Math.max(0, distance(m.at, p) - loopRadius));
  return best;
}

/** The keys of every mark a stroke passes over, each once. */
export function marksAlong(places: MarkPlaces, stroke: Point[], radius: number, loopRadius: number): string[] {
  const keys = stroke.map((p) => markAt(places, p, radius, loopRadius)).filter((key): key is string => key !== null);
  return [...new Set(keys)];
}

/** The drawing without the marks of `keys` (`markKey`). */
export function withoutMarks(drawing: Drawing, keys: string[]): Drawing {
  const gone = new Set(keys);
  return {
    ...drawing,
    currents: drawing.currents.filter((a) => !gone.has(markKey.current(a.id))),
    voltages: drawing.voltages.filter((a) => !gone.has(markKey.voltage(a.id))),
    spans: drawing.spans.filter((s) => !gone.has(markKey.span(s))),
    junctions: drawing.junctions.filter((j) => !gone.has(markKey.junction(j))),
    loops: drawing.loops.filter((l) => !gone.has(markKey.loop(l))),
  };
}
