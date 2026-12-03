import { Random } from '../../generate/random';
import { boxAround, distance, linePath, resample, type Point } from '../geometry';
import { START, type Walk, type World, type WorldShape } from '../layout';
import { clearance, jitteredGrid, type CircuitScene, type Prop } from '../scene';

export const CIRCUIT_SHAPE: WorldShape = { spine: 'meander', regionGap: 1.6, wobble: 0 };

/** The board's grid: everything sits on it, as on a real layout. */
const GRID = 20;
const snap = (p: Point): Point => ({ x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID });

/**
 * A trace from `a` to `b` as a layout tool would draw it: straight and at 45°, the diagonal
 * either in the middle or at one end.
 */
function trace(a: Point, b: Point, form: number): Point[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  const diagonal = Math.min(Math.abs(dx), Math.abs(dy));
  const straight = Math.max(Math.abs(dx), Math.abs(dy)) - diagonal;
  const along = Math.abs(dx) >= Math.abs(dy) ? { x: sx, y: 0 } : { x: 0, y: sy };
  const slant = { x: sx, y: sy };
  const go = (from: Point, dir: Point, n: number) => ({ x: from.x + dir.x * n, y: from.y + dir.y * n });
  if (form === 0) {
    const p1 = go(a, along, straight / 2);
    const p2 = go(p1, slant, diagonal);
    return [a, p1, p2, b];
  }
  if (form === 1) {
    const p1 = go(a, slant, diagonal);
    return [a, p1, b];
  }
  const p1 = go(a, along, straight);
  return [a, p1, b];
}

/**
 * A circuit board: the topics as chips on the grid, what builds on what as copper traces at 45°,
 * each region a large package outlined in silk screen, small parts and vias wherever there is
 * room, and a network port where the board begins.
 */
export function circuit(layout: World): CircuitScene {
  const { seed } = layout;
  const random = new Random(`${seed}|circuit`);
  const nodes = layout.nodes.map((n) => ({ ...n, ...snap(n) }));
  const exams = layout.exams.map((e) => ({ ...e, ...snap(e) }));
  const start = layout.start ? { ...layout.start, ...snap(layout.start) } : null;
  const regions = layout.regions.map((region, r) => {
    const members = nodes.filter((n) => n.region === r);
    return { ...region, centre: { x: members.reduce((s, n) => s + n.x, 0) / members.length, y: members.reduce((s, n) => s + n.y, 0) / members.length } };
  });
  const node = new Map(nodes.map((n) => [n.family, n]));
  const pointOf = (id: string): Point => (id === START ? start! : node.get(id)!);

  const walks: Walk[] = layout.walks.map((w) => {
    const points = trace(pointOf(w.from), pointOf(w.to), random.int(0, 2));
    return { from: w.from, to: w.to, points: resample(points, 8), d: linePath(points) };
  });
  const world: World = { ...layout, nodes, exams, start, regions, walks };

  // A package around each milestone's chips, named like a part.
  const packages = regions.flatMap((region, r) => {
    const members = nodes.filter((n) => n.region === r);
    if (!region.group || members.length < 2) return [];
    const box = boxAround(members, 90);
    const pins: string[] = [];
    for (let x = box.x + 20; x < box.x + box.width - 10; x += 24) pins.push(`M${x},${box.y - 7}v10M${x},${box.y + box.height - 3}v10`);
    for (let y = box.y + 20; y < box.y + box.height - 10; y += 24) pins.push(`M${box.x - 7},${y}h10M${box.x + box.width - 3},${y}h10`);
    return [{ box, group: region.group, name: `U${r + 1}`, pins: pins.join('') }];
  });

  const places = [...nodes, ...exams, ...(start ? [start] : [])];
  const box = boxAround(places, 200);
  const near = clearance(walks, places);
  const scatter = new Random(`${seed}|scatter`);
  const insidePackage = (p: Point, margin: number) =>
    packages.some((k) => p.x > k.box.x - margin && p.x < k.box.x + k.box.width + margin && Math.abs(p.y - k.box.y) < margin + 4) ||
    packages.some((k) => p.y > k.box.y - margin && p.y < k.box.y + k.box.height + margin && (Math.abs(p.x - k.box.x) < margin + 4 || Math.abs(p.x - k.box.x - k.box.width) < margin + 4));

  // Small parts with their names in silk, and vias, where nothing else is.
  const parts: Prop[] = [];
  const silk: CircuitScene['silk'] = [];
  const counts = [0, 0, 0, 0];
  const prefix = ['R', 'C', 'Q', 'C'];
  for (const p of jitteredGrid(box, 64, () => scatter.next())) {
    const at = snap(p);
    if (!scatter.chance(0.3) || near.walk(at) < 26 || near.place(at) < 80 || insidePackage(at, 16)) continue;
    if (parts.some((q) => distance(q, at) < 44)) continue;
    const kind = scatter.int(0, 3);
    const angle = scatter.chance(0.5) ? 0 : Math.PI / 2;
    parts.push({ ...at, size: 1, kind, angle });
    counts[kind]++;
    silk.push({ x: at.x + (angle ? 14 : 0), y: at.y + (angle ? 4 : -14), text: `${prefix[kind]}${counts[kind] + kind * 10}`, size: 9 });
  }
  const vias: Prop[] = [];
  for (const p of jitteredGrid(box, 40, () => scatter.next())) {
    const at = snap(p);
    if (!scatter.chance(0.1) || near.walk(at) < 14 || near.place(at) < 64) continue;
    if (parts.some((q) => distance(q, at) < 30) || vias.some((q) => distance(q, at) < 20)) continue;
    vias.push({ ...at, size: 1 });
  }
  const holes: Prop[] = [
    { x: box.x + 30, y: box.y + 30, size: 1 },
    { x: box.x + box.width - 30, y: box.y + 30, size: 1 },
    { x: box.x + 30, y: box.y + box.height - 30, size: 1 },
    { x: box.x + box.width - 30, y: box.y + box.height - 30, size: 1 },
  ];
  const port: Prop | null = start ? { ...start, size: 1, angle: Math.atan2(start.dir.y, start.dir.x) } : null;

  return {
    style: 'circuit',
    world,
    box: { x: box.x - 60, y: box.y - 60, width: box.width + 120, height: box.height + 120 },
    board: box,
    walks,
    start: start ? { x: start.x, y: start.y, dir: start.dir } : null,
    packages,
    parts,
    vias,
    holes,
    silk,
    port,
  };
}
