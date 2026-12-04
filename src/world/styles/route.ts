import type { Random } from '../../generate/random';
import { distance, linePath, polylineCrossings, resample, type Point } from '../geometry';
import { CLEAR, type Walk, type World } from '../layout';

/** How a style routes its walks: the corners of a way from `a` to `b` in one of its `forms`, all on the grid `snap` gives. */
export interface Router {
  trace(a: Point, b: Point, form: number): Point[];
  forms: number;
  /** Which form each walk tries first is drawn from 0 to this. */
  firstOf: number;
  /** The forms of the two halves of a detour by way of a point beside the middle. */
  detours: [number, number][];
  /** How far beside the middle the detours' points lie, either way. */
  offsets?: number[];
  snap(p: Point): Point;
}

/**
 * The layout's walks routed as a layout tool would: each in the first of its forms (a random one
 * first) that crosses no walk routed before and runs past no place, else, should all of them meet
 * trouble, by way of a point beside the middle; else the way with the fewest troubles. A place
 * keeps walks `clear` of it, or the layout's `CLEAR`.
 */
export function routeWalks(layout: World, pointOf: (id: string) => Point, spots: (Point & { id: string; clear?: number })[], router: Router, random: Random): Walk[] {
  const walks: Walk[] = [];
  for (const w of layout.walks) {
    const [a, b] = [pointOf(w.from), pointOf(w.to)];
    const first = random.int(0, router.firstOf);
    const length = distance(a, b) || 1;
    const normal = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length };
    const shapes: Point[][] = Array.from({ length: router.forms }, (_, k) => router.trace(a, b, (first + k) % router.forms));
    for (const reach of router.offsets ?? [40, 80, 120])
      for (const off of [reach, -reach]) {
        const via = router.snap({ x: (a.x + b.x) / 2 + normal.x * off, y: (a.y + b.y) / 2 + normal.y * off });
        for (const [f, g] of router.detours) shapes.push([...router.trace(a, via, f), ...router.trace(via, b, g).slice(1)]);
      }
    // The first with the fewest troubles: the plain forms come first, so a detour only where it helps.
    let best: { corners: Point[]; points: Point[]; troubles: number } | undefined;
    for (const corners of shapes) {
      const points = resample(corners, 8);
      const crossings = walks.reduce((sum, v) => {
        const shared = [v.from, v.to].filter((id) => id === w.from || id === w.to).map((id) => pointOf(id));
        return sum + polylineCrossings(points, v.points, shared, 40).length;
      }, 0);
      const past = spots.filter((p) => p.id !== w.from && p.id !== w.to && points.some((q) => distance(p, q) < (p.clear ?? CLEAR))).length;
      if (!best || crossings + past < best.troubles) best = { corners, points, troubles: crossings + past };
      if (!best.troubles) break;
    }
    walks.push({ from: w.from, to: w.to, points: best!.points, d: linePath(best!.corners) });
  }
  return walks;
}
