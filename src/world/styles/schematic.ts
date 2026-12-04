import { Random } from '../../generate/random';
import { boxAround, distance, type Box, type Point } from '../geometry';
import { CLEAR, SPACING, START, type Walk, type World, type WorldShape } from '../layout';
import { junctions } from '../junctions';
import { clearance, jitteredGrid, type SchematicScene } from '../scene';
import { routeWalks } from './route';

export const SCHEMATIC_SHAPE: WorldShape = { spine: 'meander', regionGap: 1.6, wobble: 0, octilinear: true };

/** The drawing's grid: wires and symbols sit on it, as in a schematic editor. */
const GRID = 20;
const snap = (p: Point): Point => ({ x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID });

/** How many forms a wire can take. */
const FORMS = 6;

/**
 * A wire from `a` to `b` as a schematic is drawn: only across and up or down, with its bend in the
 * middle across (0) or up/down (3), across first then up/down (1) or the other way (2), or bent a
 * quarter of the way from either end (4, 5).
 */
function wire(a: Point, b: Point, form: number): Point[] {
  const across = (k: number) => {
    const x = snap({ x: a.x + (b.x - a.x) * k, y: 0 }).x;
    return [a, { x, y: a.y }, { x, y: b.y }, b];
  };
  switch (form) {
    case 1:
      return [a, { x: b.x, y: a.y }, b];
    case 2:
      return [a, { x: a.x, y: b.y }, b];
    case 3: {
      const y = snap({ x: 0, y: (a.y + b.y) / 2 }).y;
      return [a, { x: a.x, y }, { x: b.x, y }, b];
    }
    case 4:
      return across(0.25);
    case 5:
      return across(0.75);
    default:
      return across(0.5);
  }
}

/** The symbols' designators and the values written beside them, by kind. */
const PREFIX = ['R', 'C', 'L', 'D'];
const VALUES = [
  ['100 Ω', '220 Ω', '470 Ω', '1 kΩ', '4k7', '10 kΩ', '33 kΩ'],
  ['100 nF', '1 µF', '10 µF', '47 µF', '220 pF'],
  ['10 mH', '2µ2', '100 µH', '1 H'],
  ['1N4148', '1N4007', 'BAT54'],
];
/** How long a straight run of wire a symbol needs, and how far symbols keep from places, crossings and each other. */
const RUN = 120;
const SYMBOL_CLEAR = { place: CLEAR + 30, junction: 60, symbol: 90 };

/** What is written beside the circuit. */
const NOTES = ['U = R · I', 'P = U · I', 'Σ I = 0', 'Σ U = 0', 'τ = R · C', 'R = ρ · l / A', 'f = 50 Hz', 'X꜀ = 1 / ωC', 'Rₑ = R₁ + R₂', 'Q = C · U'];
const CHAR = 9;
/** How near a note may come to a wire and to a place. */
export const NOTE_CLEAR = { walk: 30, place: 96 };

/** The straight runs of a walk (its sampled points across or up/down in a row), longest first. */
function runs(walk: Walk): { from: Point; to: Point; length: number }[] {
  const out: { from: Point; to: Point; length: number }[] = [];
  const { points } = walk;
  let begin = 0;
  const way = (i: number) => {
    const [p, q] = [points[i], points[i + 1]];
    return Math.abs(q.y - p.y) < 0.01 ? 'x' : Math.abs(q.x - p.x) < 0.01 ? 'y' : '';
  };
  for (let i = 0; i < points.length - 1; i++) {
    const last = i === points.length - 2 || way(i + 1) !== way(i);
    if (!last) continue;
    if (way(i)) out.push({ from: points[begin], to: points[i + 1], length: distance(points[begin], points[i + 1]) });
    begin = i + 1;
  }
  return out.sort((a, b) => b.length - a.length);
}

/**
 * A schematic on a blueprint sheet: the topics as nodes of a circuit, what builds on what as wires
 * at right angles with resistors, capacitors, coils and diodes on their long runs, each milestone
 * a dashed frame, a voltage source where the circuit begins, and a drawing border with zones and a
 * title block around it all.
 */
export function schematic(layout: World): SchematicScene {
  const { seed } = layout;
  const random = new Random(`${seed}|schematic`);
  const nodes = layout.nodes.map((n) => ({ ...n, ...snap(n) }));
  const exams = layout.exams.map((e) => ({ ...e, ...snap(e) }));
  const start = layout.start ? { ...layout.start, ...snap(layout.start) } : null;
  const node = new Map(nodes.map((n) => [n.family, n]));
  const pointOf = (id: string): Point => (id === START ? start! : node.get(id)!);
  // An exam's meter is bigger than a topic's node: wires keep farther from it.
  const spots = [...nodes.map((n) => ({ ...n, id: n.family })), ...exams.map((e) => ({ ...e, clear: SPACING * 0.55 })), ...(start ? [{ ...start, id: START }] : [])];
  const walks = routeWalks(layout, pointOf, spots, { trace: wire, forms: FORMS, firstOf: 3, detours: [[1, 2], [2, 1], [0, 3], [3, 0], [1, 1], [2, 2], [0, 0], [3, 3]], offsets: [40, 80, 120, 160, 200, 240], snap }, random);
  const world: World = { ...layout, nodes, exams, start, walks };
  const begin = start ? { x: start.x, y: start.y, dir: start.dir } : null;
  const crossings = junctions({ world, start: begin, walks });

  // A frame around each milestone's topics.
  const frames: SchematicScene['frames'] = [];
  layout.regions.forEach((region, r) => {
    const members = nodes.filter((n) => n.region === r);
    if (!region.group || members.length < 2) return;
    const box = boxAround(members, 90);
    const corner = snap(box);
    frames.push({ box: { ...corner, width: Math.round(box.width / GRID) * GRID, height: Math.round(box.height / GRID) * GRID }, group: region.group, name: `F${frames.length + 1}` });
  });

  // The sheet: room around everything, a border inside it, zones along the border, a title block.
  const places = [...nodes, ...exams, ...(start ? [start] : [])];
  const sheet = boxAround(places, 220);
  const border: Box = { x: sheet.x + 30, y: sheet.y + 30, width: sheet.width - 60, height: sheet.height - 60 };
  const zones: SchematicScene['zones'] = [];
  const columns = Math.max(2, Math.round(border.width / 220));
  const rows = Math.max(2, Math.round(border.height / 220));
  for (let k = 0; k < columns; k++) {
    const x = border.x + ((k + 0.5) * border.width) / columns;
    zones.push({ x, y: border.y - 10, text: `${k + 1}` }, { x, y: border.y + border.height + 22, text: `${k + 1}` });
  }
  for (let k = 0; k < rows; k++) {
    const y = border.y + ((k + 0.5) * border.height) / rows + 6;
    const text = String.fromCharCode(65 + (k % 26));
    zones.push({ x: border.x - 15, y, text }, { x: border.x + border.width + 15, y, text });
  }
  const titleBlock: Box = { x: border.x + border.width - 280, y: border.y + border.height - 80, width: 280, height: 80 };

  // Symbols on the long straight runs, each walk at most one, clear of places, crossings and each other.
  const parts = new Random(`${seed}|parts`);
  const components: SchematicScene['components'] = [];
  const counts = [0, 0, 0, 0];
  for (const walk of walks) {
    if (!parts.chance(0.75)) continue;
    for (const run of runs(walk)) {
      if (run.length < RUN) break;
      const centre = snap({ x: (run.from.x + run.to.x) / 2, y: (run.from.y + run.to.y) / 2 });
      // Snapped off the wire's line, keep its line.
      const at = Math.abs(run.from.y - run.to.y) < 0.01 ? { x: centre.x, y: run.from.y } : { x: run.from.x, y: centre.y };
      if (spots.some((s) => distance(s, at) < SYMBOL_CLEAR.place) || crossings.some((j) => distance(j, at) < SYMBOL_CLEAR.junction)) continue;
      if (components.some((c) => distance(c, at) < SYMBOL_CLEAR.symbol)) continue;
      const kind = parts.int(0, 3);
      const angle = Math.atan2(run.to.y - run.from.y, run.to.x - run.from.x);
      // The label beside it: above a wire across, to the right of one up or down.
      const side = Math.abs(Math.sin(angle)) < 0.5 ? { x: 0, y: -1 } : { x: 1, y: 0 };
      counts[kind]++;
      components.push({ ...at, size: 1, kind, angle, side, name: `${PREFIX[kind]}${counts[kind]}`, value: parts.pick(VALUES[kind]) });
      break;
    }
  }

  // Notes beside the circuit where there is room.
  const near = clearance(walks, places);
  const scatter = new Random(`${seed}|notes`);
  const texts = scatter.shuffle(NOTES);
  const inFrame = (p: Point, margin: number) =>
    frames.some((f) => p.x > f.box.x - margin && p.x < f.box.x + f.box.width + margin && p.y > f.box.y - margin - 24 && p.y < f.box.y + f.box.height + margin);
  const inTitle = (p: Point) => p.x > titleBlock.x - 20 && p.y > titleBlock.y - 30;
  const notes: SchematicScene['notes'] = [];
  for (const p of jitteredGrid(border, 180, () => scatter.next())) {
    if (!scatter.chance(0.35) || notes.length >= texts.length) continue;
    const text = texts[notes.length];
    const half = (text.length * CHAR) / 2;
    const ends = [p, { x: p.x - half, y: p.y }, { x: p.x + half, y: p.y }];
    if (ends.some((e) => near.walk(e) < NOTE_CLEAR.walk || near.place(e) < NOTE_CLEAR.place || inFrame(e, 12) || inTitle(e))) continue;
    if (ends.some((e) => e.x < border.x + 20 || e.x > border.x + border.width - 20 || e.y < border.y + 30 || e.y > border.y + border.height - 20)) continue;
    if (components.some((c) => distance(c, p) < half + 70) || notes.some((n) => Math.abs(n.y - p.y) < 40 && Math.abs(n.x - p.x) < half + (n.text.length * CHAR) / 2 + 30)) continue;
    notes.push({ ...p, text });
  }

  return {
    style: 'schematic',
    world,
    box: { x: sheet.x - 60, y: sheet.y - 60, width: sheet.width + 120, height: sheet.height + 120 },
    sheet,
    border,
    zones,
    titleBlock,
    walks,
    start: begin,
    junctions: crossings,
    frames,
    components,
    notes,
    // Turned the way out, to the nearest right angle as everything on the sheet.
    source: start ? { ...start, size: 1, angle: (Math.round(Math.atan2(start.dir.y, start.dir.x) / (Math.PI / 2)) * Math.PI) / 2 } : null,
  };
}
