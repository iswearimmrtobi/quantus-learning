import { Random } from '../../generate/random';
import { boxAround, chaikin, contours, distance, linePath, smoothCurve, type Point } from '../geometry';
import { SPACING, type Walk, type World, type WorldShape } from '../layout';
import { fbm } from '../noise';
import { junctions, signOf } from '../junctions';
import { clearance, jitteredGrid, type Prop, type TrailScene } from '../scene';

/** How far mountains keep from rivers and ponds. */
const DRY = 120;

export const TRAIL_SHAPE: WorldShape = { spine: 'column', regionGap: 1.05, wobble: 0.14 };

/**
 * A trail down through the countryside: roads from topic to topic, a river or two across with
 * bridges where a road meets one, a village at each topic, fences, bushes and signposts by the
 * roads, fields with windmills and barns, ponds, meadows with sheep and cows, forests where the
 * noise says so, mountains off to the sides, and a gate where the trail begins.
 */
export function trail(world: World): TrailScene {
  const { seed } = world;
  const random = new Random(`${seed}|trail`);
  const forest = fbm(new Random(`${seed}|forest`), 3);
  const meadow = fbm(new Random(`${seed}|meadow`), 3);
  const bend = fbm(new Random(`${seed}|river`), 3);
  const places = [...world.nodes, ...world.exams, ...(world.start ? [world.start] : [])];
  const box = boxAround(places, SPACING * 1.6);

  // The start: a gate on the road to the first topic.
  const walks: Walk[] = world.walks;
  const start = world.start ? { x: world.start.x, y: world.start.y, dir: world.start.dir } : null;
  const gate: Prop | null = start ? { ...start, size: 1, angle: Math.atan2(start.dir.y, start.dir.x) } : null;

  // Rivers: across the world through the widest gaps between the topics, bending no further than the gap allows.
  const ys = [...places.map((p) => p.y)].sort((p, q) => p - q);
  const gaps = ys
    .slice(1)
    .map((y, i) => ({ y: (y + ys[i]) / 2, room: y - ys[i] }))
    .filter((g) => g.room > 110)
    .sort((p, q) => q.room - p.room);
  const rivers: TrailScene['rivers'] = [];
  const riverPoints: Point[][] = [];
  for (const gap of gaps.slice(0, gaps.length > 3 && random.chance(0.6) ? 2 : 1)) {
    const swing = Math.min(70, gap.room / 2 - 45);
    const points: Point[] = [];
    for (let x = box.x - 40; x <= box.x + box.width + 40; x += 60) points.push({ x, y: gap.y + bend(x / 260, gap.y / 260) * swing });
    const curve = smoothCurve(points);
    rivers.push({ d: curve.d, width: 22 + random.next() * 14 });
    riverPoints.push(curve.samples);
  }
  // A bridge where a road crosses a river.
  const bridges: Prop[] = [];
  for (const walk of walks)
    for (const river of riverPoints) {
      let best: { at: number; d: number } | null = null;
      walk.points.forEach((p, i) => {
        const d = Math.min(...river.map((q) => distance(p, q)));
        if (d < 10 && (!best || d < best.d)) best = { at: i, d };
      });
      if (best) {
        const i = (best as { at: number }).at;
        const a = walk.points[Math.max(0, i - 1)];
        const b = walk.points[Math.min(walk.points.length - 1, i + 1)];
        bridges.push({ ...walk.points[i], size: 1, angle: Math.atan2(b.y - a.y, b.x - a.x) });
      }
    }

  const near = clearance(walks, places);
  const wet = clearance(
    riverPoints.map((points) => ({ from: '', to: '', points, d: '' })),
    [],
    128,
  );
  const free = (p: Point, road: number, place: number, river: number) => near.walk(p) > road && near.place(p) > place && wet.walk(p) > river;

  // Villages: a few houses and a barn around each topic, clear of the roads, its name and the river.
  const village = new Random(`${seed}|village`);
  const houses: Prop[] = [];
  const clearOfName = (p: Point) => world.nodes.every((n) => distance(n, p) > 52 && (Math.abs(p.x - n.x) > 84 || p.y - n.y < -40 || p.y - n.y > 72));
  const built = (p: Point, room: number) => houses.every((h) => distance(h, p) > room);
  for (const n of world.nodes) {
    const want = village.int(2, 4);
    const turn = village.next() * Math.PI * 2;
    let made = 0;
    for (let k = 0; k < 24 && made < want; k++) {
      const angle = turn + k * 2.39996;
      const r = 62 + village.next() * 38;
      const p = { x: n.x + Math.cos(angle) * r, y: n.y + Math.sin(angle) * r };
      if (near.walk(p) < 24 || wet.walk(p) < 34 || !clearOfName(p) || !built(p, 30) || !places.every((q) => q === n || distance(q, p) > 90)) continue;
      houses.push({ ...p, size: 0.9 + village.next() * 0.25, kind: made === 2 ? 2 : village.int(0, 1), angle: (village.next() - 0.5) * 0.3 });
      made++;
    }
  }

  // By the roads: fences along some stretches, bushes now and then, a signpost where roads meet.
  const roadside = new Random(`${seed}|roadside`);
  const fences: string[] = [];
  const fenced: Point[] = [];
  const normalAt = (points: Point[], i: number) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const length = distance(a, b) || 1;
    return { x: -(b.y - a.y) / length, y: (b.x - a.x) / length };
  };
  for (const walk of walks) {
    if (walk.points.length < 20 || !roadside.chance(0.45)) continue;
    const side = roadside.chance(0.5) ? 1 : -1;
    const from = Math.floor(walk.points.length * (0.2 + roadside.next() * 0.25));
    const to = Math.min(walk.points.length - 6, from + 6 + roadside.int(0, 8));
    const line = walk.points.slice(from, to).map((p, k) => {
      const normal = normalAt(walk.points, from + k);
      return { x: p.x + normal.x * side * 17, y: p.y + normal.y * side * 17 };
    });
    if (line.length < 4 || line.some((p) => near.walk(p) < 12 || near.place(p) < 56 || wet.walk(p) < 22 || !built(p, 22))) continue;
    fences.push(linePath(line));
    fenced.push(...line);
  }
  const offFences = (p: Point, room: number) => fenced.every((q) => distance(q, p) > room);
  const crossroads = junctions({ world, start, walks });
  const offCrossroads = (p: Point, room: number) => crossroads.every((j) => distance(j, p) > room + 12 && distance(signOf(j), p) > room);
  const bushes: Prop[] = [];
  for (const walk of walks)
    for (let i = 4; i < walk.points.length - 4; i += 5) {
      if (!roadside.chance(0.22)) continue;
      const normal = normalAt(walk.points, i);
      const side = roadside.chance(0.5) ? 1 : -1;
      const r = 22 + roadside.next() * 10;
      const p = { x: walk.points[i].x + normal.x * side * r, y: walk.points[i].y + normal.y * side * r };
      if (near.walk(p) < 16 || near.place(p) < 56 || wet.walk(p) < 22 || !built(p, 22) || !offFences(p, 12) || !offCrossroads(p, 18) || bushes.some((b) => distance(b, p) < 18)) continue;
      bushes.push({ ...p, size: 0.8 + roadside.next() * 0.4, kind: roadside.int(0, 1) });
    }
  const signs: Prop[] = [];
  for (const n of world.nodes) {
    if (walks.filter((w) => w.from === n.family || w.to === n.family).length < 3) continue;
    for (let k = 0; k < 12; k++) {
      const angle = (k / 12) * Math.PI * 2;
      const p = { x: n.x + Math.cos(angle) * 50, y: n.y + Math.sin(angle) * 50 };
      if (near.walk(p) < 16 || !clearOfName(p) || !built(p, 24) || !offFences(p, 14) || bushes.some((b) => distance(b, p) < 16)) continue;
      signs.push({ ...p, size: 1 });
      break;
    }
  }
  const offBuilt = (p: Point) => built(p, 30) && offFences(p, 14) && bushes.every((b) => distance(b, p) > 14) && signs.every((q) => distance(q, p) > 18) && offCrossroads(p, 18);

  // Meadows: lighter patches of grass where the noise is high.
  const meadows = contours((x, y) => meadow(x / 240, y / 240), box, 18, 0.25).map((ring) => linePath(chaikin(ring, 2), true));

  // Fields: rows of crops in tilted patches, where nothing else is.
  const scatter = new Random(`${seed}|scatter`);
  const fields: TrailScene['fields'] = [];
  const fieldBoxes: Point[] = [];
  const fieldSizes: { w: number; angle: number }[] = [];
  for (const p of jitteredGrid(box, 150, () => scatter.next())) {
    if (!scatter.chance(0.7) || !free(p, 60, 120, 50) || forest(p.x / 200, p.y / 200) > 0.15 || !built(p, 80) || !offFences(p, 60)) continue;
    const [w, h] = [70 + scatter.next() * 50, 50 + scatter.next() * 40];
    const angle = (scatter.next() - 0.5) * 0.7;
    const corner = (u: number, v: number) => ({
      x: p.x + (u * w * Math.cos(angle) - v * h * Math.sin(angle)) / 2,
      y: p.y + (u * w * Math.sin(angle) + v * h * Math.cos(angle)) / 2,
    });
    const ring = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    const furrows = Array.from({ length: 5 }, (_, k) => {
      const v = -0.7 + (k * 1.4) / 4;
      return linePath([corner(-0.85, v), corner(0.85, v)]);
    }).join('');
    fields.push({ d: linePath(ring, true), kind: scatter.int(0, 2), rows: furrows });
    fieldBoxes.push(p);
    fieldSizes.push({ w, angle });
  }
  const offFields = (p: Point) => fieldBoxes.every((f) => distance(f, p) > 75);

  // Ponds: a few small round waters.
  const ponds: string[] = [];
  const pondAt: Point[] = [];
  for (const p of jitteredGrid(box, 320, () => scatter.next())) {
    if (!scatter.chance(0.35) || !free(p, 60, 110, 80) || !offFields(p) || !built(p, 70)) continue;
    const ring = Array.from({ length: 7 }, (_, k) => {
      const angle = (k / 7) * Math.PI * 2;
      const r = 22 + scatter.next() * 16;
      return { x: p.x + Math.cos(angle) * r * 1.3, y: p.y + Math.sin(angle) * r };
    });
    ponds.push(linePath(chaikin(ring, 3), true));
    pondAt.push(p);
  }

  // Farms: a windmill or a barn beside about a third of the fields.
  const farm = new Random(`${seed}|farm`);
  const farms: Prop[] = [];
  fieldBoxes.forEach((f, k) => {
    if (!farm.chance(0.35)) return;
    const { w, angle } = fieldSizes[k];
    for (const side of farm.chance(0.5) ? [1, -1] : [-1, 1]) {
      const p = { x: f.x + Math.cos(angle) * side * (w / 2 + 34), y: f.y + Math.sin(angle) * side * (w / 2 + 34) };
      if (!free(p, 30, 80, 30) || !offBuilt(p) || fieldBoxes.some((g, j) => j !== k && distance(g, p) < 75) || pondAt.some((q) => distance(q, p) < 60) || farms.some((q) => distance(q, p) < 60)) continue;
      farms.push({ ...p, size: 1, kind: farm.int(0, 1) });
      return;
    }
  });
  const offFarms = (p: Point, room: number) => farms.every((q) => distance(q, p) > room);

  // Mountains far off the road; forests where the noise says so; stones and flowers here and there.
  const mountains: Prop[] = [];
  const far = clearance(walks, places, 192);
  for (const p of jitteredGrid(box, 60, () => scatter.next()))
    if (near.place(p) > 230 && far.walk(p) > 160 && wet.walk(p) >= DRY && pondAt.every((q) => distance(p, q) > DRY) && offFields(p) && offFarms(p, 60) && built(p, 60))
      mountains.push({ ...p, size: 0.8 + scatter.next() * 0.6, kind: scatter.int(0, 2) });
  const trees: Prop[] = [];
  for (const p of jitteredGrid(box, 24, () => scatter.next())) {
    if (forest(p.x / 200, p.y / 200) < 0.22 || !free(p, 24, 70, 26) || !offFields(p) || !offBuilt(p) || !offFarms(p, 36)) continue;
    if (mountains.some((m) => distance(m, p) < 34 * m.size)) continue;
    trees.push({ ...p, size: 0.8 + scatter.next() * 0.45, kind: scatter.int(0, 2) });
  }
  const stones: Prop[] = [];
  const flowers: Prop[] = [];
  for (const p of jitteredGrid(box, 70, () => scatter.next())) {
    if (!free(p, 18, 60, 20) || !offFields(p) || !offBuilt(p) || !offFarms(p, 30) || trees.some((t) => distance(t, p) < 16)) continue;
    if (scatter.chance(0.15)) stones.push({ ...p, size: 0.7 + scatter.next() * 0.6 });
    else if (scatter.chance(0.3)) flowers.push({ ...p, size: 1, kind: scatter.int(0, 2) });
  }
  // Sheep or cows grazing in twos to fives on the meadows, clear of everything.
  const herd = new Random(`${seed}|herd`);
  const animals: Prop[] = [];
  const grazing = (p: Point) =>
    meadow(p.x / 240, p.y / 240) > 0.3 && free(p, 30, 90, 30) && offFields(p) && offBuilt(p) && offFarms(p, 40) && pondAt.every((q) => distance(q, p) > 50) && trees.every((t) => distance(t, p) > 16) && animals.every((a) => distance(a, p) > 14);
  for (const p of jitteredGrid(box, 210, () => herd.next())) {
    if (!herd.chance(0.5) || !grazing(p)) continue;
    const kind = herd.int(0, 1);
    const count = herd.int(2, 5);
    for (let k = 0; k < count * 3 && animals.filter((a) => distance(a, p) < 50).length < count; k++) {
      const q = { x: p.x + (herd.next() - 0.5) * 70, y: p.y + (herd.next() - 0.5) * 50 };
      if (grazing(q)) animals.push({ ...q, size: 1, kind, angle: herd.chance(0.5) ? 1 : -1 });
    }
  }

  mountains.sort((a, b) => a.y - b.y);
  trees.sort((a, b) => a.y - b.y);
  houses.sort((a, b) => a.y - b.y);
  farms.sort((a, b) => a.y - b.y);
  animals.sort((a, b) => a.y - b.y);

  return {
    style: 'trail',
    world,
    box,
    walks,
    start,
    junctions: crossroads,
    rivers,
    bridges,
    fields,
    ponds,
    meadows,
    mountains,
    trees,
    stones,
    flowers,
    houses,
    fences,
    bushes,
    signs,
    farms,
    animals,
    gate,
    compass: { x: box.x + box.width - 90, y: box.y + 90, size: 1 },
  };
}
