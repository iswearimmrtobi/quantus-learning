import { distance, polylineCrossings, type Point } from './geometry';
import { SPACING, START, type Walk } from './layout';
import type { Scene } from './scene';
import { CELL, COAST, islandHeights } from './styles/islands';

/** What the map must not have. */
export type ProblemKind = 'crossing' | 'walk-near-place' | 'too-close' | 'islands-joined' | 'mountain-at-coast';

/** A rule the map breaks, where, and what breaks it. */
export interface Problem extends Point {
  kind: ProblemKind;
  what: string;
}

/** A place of the map with its id as walks name it. */
interface Spot extends Point {
  id: string;
  kind: 'topic' | 'exam' | 'start';
}

/** How near a walk may come to a place it does not go to. */
const WALK_CLEAR = { topic: SPACING * 0.4, exam: SPACING * 0.5, start: SPACING * 0.3 };
/** Two walks from or to the same place may meet this near it. */
const JOIN = 40;

/**
 * What `scene` breaks of the map's rules: walks crossing each other or running past a place they do
 * not go to, places too close together, islands of two regions grown into one, mountains at the
 * coast. An empty list is a good map.
 */
export function problems(scene: Scene): Problem[] {
  const { world, walks } = scene;
  const out: Problem[] = [];
  const spots: Spot[] = [
    ...world.nodes.map((n) => ({ x: n.x, y: n.y, id: n.family, kind: 'topic' as const })),
    ...world.exams.map((e) => ({ x: e.x, y: e.y, id: e.id, kind: 'exam' as const })),
    ...(scene.start ? [{ x: scene.start.x, y: scene.start.y, id: START, kind: 'start' as const }] : []),
  ];
  const spotOf = new Map(spots.map((s) => [s.id, s]));
  const ends = (a: Walk, b: Walk) => [a.from, a.to].filter((id) => id === b.from || id === b.to).flatMap((id) => spotOf.get(id) ?? []);

  for (let i = 0; i < walks.length; i++)
    for (let j = i + 1; j < walks.length; j++)
      for (const p of polylineCrossings(walks[i].points, walks[j].points, ends(walks[i], walks[j]), JOIN))
        out.push({ ...p, kind: 'crossing', what: `${walks[i].from}→${walks[i].to} × ${walks[j].from}→${walks[j].to}` });

  for (const walk of walks)
    for (const spot of spots) {
      if (spot.id === walk.from || spot.id === walk.to) continue;
      const nearest = walk.points.reduce((best, p) => (distance(p, spot) < distance(best, spot) ? p : best));
      if (distance(nearest, spot) < WALK_CLEAR[spot.kind]) out.push({ ...nearest, kind: 'walk-near-place', what: `${walk.from}→${walk.to} at ${spot.id}` });
    }

  for (let i = 0; i < spots.length; i++)
    for (let j = i + 1; j < spots.length; j++) {
      const [a, b] = [spots[i], spots[j]];
      const want = a.kind === 'start' || b.kind === 'start' ? SPACING * 0.6 : SPACING * 0.9;
      if (distance(a, b) < want) out.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, kind: 'too-close', what: `${a.id}–${b.id}` });
    }

  if (scene.style === 'islands') {
    const { box, grid, columns, rows, at } = islandHeights(world);
    // The land as islands: each grid point above the coast labelled with its island.
    const island = new Int32Array(columns * rows).fill(-1);
    let count = 0;
    for (let k = 0; k < island.length; k++) {
      if (island[k] >= 0 || grid[k] <= COAST) continue;
      const stack = [k];
      island[k] = count;
      while (stack.length) {
        const c = stack.pop()!;
        const [i, j] = [c % columns, Math.floor(c / columns)];
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [ni, nj] = [i + di, j + dj];
          if (ni < 0 || nj < 0 || ni >= columns || nj >= rows) continue;
          const n = nj * columns + ni;
          if (island[n] < 0 && grid[n] > COAST) {
            island[n] = count;
            stack.push(n);
          }
        }
      }
      count++;
    }
    const islandAt = (p: Point) => island[Math.round((p.y - box.y) / CELL) * columns + Math.round((p.x - box.x) / CELL)];
    const regionOn = new Map<number, number>();
    for (const n of world.nodes) {
      const k = islandAt(n);
      if (k < 0) continue;
      const other = regionOn.get(k);
      if (other === undefined) regionOn.set(k, n.region);
      else if (other !== n.region) out.push({ x: n.x, y: n.y, kind: 'islands-joined', what: `region ${n.region} with ${other} at ${n.family}` });
    }
    for (const m of scene.mountains)
      find: for (const r of [30, 55, 80])
        for (let k = 0; k < 8; k++) {
          const q = { x: m.x + Math.cos((k * Math.PI) / 4) * r, y: m.y + Math.sin((k * Math.PI) / 4) * r };
          if (at(q) < COAST) {
            out.push({ x: m.x, y: m.y, kind: 'mountain-at-coast', what: `${Math.round(m.x)},${Math.round(m.y)}` });
            break find;
          }
        }
  }
  return out;
}
