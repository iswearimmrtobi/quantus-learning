import { distance, polylineCrossings, type Point } from './geometry';
import { SPACING, START, type Walk } from './layout';
import type { Prop, SceneBase } from './scene';

/** A place of the map with its id as walks name it. */
export interface Spot extends Point {
  id: string;
  kind: 'topic' | 'exam' | 'start';
}

/**
 * Where two walks cross on purpose: a crossroads (a signpost beside it, `side` the way to it, between
 * the walks where they are widest apart), a buoy at sea (`kind` 1) or, on a board, a jumper along the
 * second walk (`angle`).
 */
export interface Junction extends Prop {
  angle: number;
  side: Point;
}

/** Two walks from or to the same place may meet this near it. */
export const JOIN = 40;
/** How close to a junction a crossing counts as it. */
export const AT_JUNCTION = 10;
/** The least angle two walks cross at to make a junction, and how far it keeps from places and from another. */
const ANGLE = (35 * Math.PI) / 180;
const CLEAR = SPACING * 0.35;
const APART = 40;

/** Where a junction's signpost stands. */
export const signOf = (j: Junction): Point => ({ x: j.x + j.side.x * 24, y: j.y + j.side.y * 24 });

/** The places of a scene: its topics, exams and start. */
export function spotsOf(scene: Pick<SceneBase, 'world' | 'start'>): Spot[] {
  const { world } = scene;
  return [
    ...world.nodes.map((n) => ({ x: n.x, y: n.y, id: n.family, kind: 'topic' as const })),
    ...world.exams.map((e) => ({ x: e.x, y: e.y, id: e.id, kind: 'exam' as const })),
    ...(scene.start ? [{ x: scene.start.x, y: scene.start.y, id: START, kind: 'start' as const }] : []),
  ];
}

/** Where walks `a` and `b` cross, apart from near a place they share. */
export function crossingsOf(a: Walk, b: Walk, spotOf: Map<string, Spot>): Point[] {
  const shared = [a.from, a.to].filter((id) => id === b.from || id === b.to).flatMap((id) => spotOf.get(id) ?? []);
  return polylineCrossings(a.points, b.points, shared, JOIN);
}

/** The direction of `walk` where it passes nearest `p`, as a unit vector. */
function directionAt(walk: Walk, p: Point): Point {
  let best = 1;
  for (let i = 1; i < walk.points.length; i++) if (distance(walk.points[i], p) + distance(walk.points[i - 1], p) < distance(walk.points[best], p) + distance(walk.points[best - 1], p)) best = i;
  const [a, b] = [walk.points[best - 1], walk.points[best]];
  const length = distance(a, b) || 1;
  return { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
}

/**
 * The crossings the layout kept that can stand as junctions: two walks crossing once, steeply
 * enough, away from every place and from another junction. The others stay problems.
 */
export function junctions(scene: Pick<SceneBase, 'world' | 'start' | 'walks'>): Junction[] {
  const spots = spotsOf(scene);
  const spotOf = new Map(spots.map((s) => [s.id, s]));
  const { walks } = scene;
  const out: Junction[] = [];
  for (let i = 0; i < walks.length; i++)
    for (let j = i + 1; j < walks.length; j++) {
      const found = crossingsOf(walks[i], walks[j], spotOf);
      if (found.length !== 1) continue;
      const [p] = found;
      const [u, v] = [directionAt(walks[i], p), directionAt(walks[j], p)];
      const cos = u.x * v.x + u.y * v.y;
      if (Math.acos(Math.min(1, Math.abs(cos))) < ANGLE) continue;
      if (spots.some((s) => distance(s, p) < CLEAR) || out.some((q) => distance(q, p) < APART)) continue;
      // The wider of the two angles between the walks: its middle is the way to the signpost.
      const middle = cos < 0 ? { x: u.x + v.x, y: u.y + v.y } : { x: u.x - v.x, y: u.y - v.y };
      const length = Math.hypot(middle.x, middle.y) || 1;
      out.push({ ...p, size: 1, angle: Math.atan2(v.y, v.x), side: { x: middle.x / length, y: middle.y / length } });
    }
  return out;
}
