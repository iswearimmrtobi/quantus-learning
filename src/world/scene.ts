import type { Box, Point } from './geometry';
import type { Junction } from './junctions';
import type { Walk, World } from './layout';

/** The world styles: a subject chooses one. */
export type WorldStyle = 'islands' | 'trail' | 'circuit' | 'plot' | 'schematic';
export const WORLD_STYLES: WorldStyle[] = ['islands', 'trail', 'circuit', 'plot', 'schematic'];

/** A small thing placed on the map: where, how big, and turned how far (radians). */
export interface Prop extends Point {
  size: number;
  angle?: number;
  /** Which of a style's kinds of things it is. */
  kind?: number;
}

/** What every style's scene has: the world it was drawn from, its box, its walks (the style's own ways), and where it starts. */
export interface SceneBase {
  world: World;
  box: Box;
  walks: Walk[];
  /** Where the world begins (a harbour, a gate, a port), if the style has one. */
  start: (Point & { dir: Point }) | null;
  /** Where walks the layout could not keep apart cross on purpose. */
  junctions: Junction[];
}

export interface IslandScene extends SceneBase {
  style: 'islands';
  shallows: string[];
  sand: string[];
  grass: string[];
  hills: string[];
  /** Walks over a little water: a bridge. */
  bridges: string[];
  /** Walks over a lot of water: a boat on the way. */
  boats: Prop[];
  mountains: Prop[];
  trees: Prop[];
  waves: Prop[];
  harbour: { pier: string; ship: Prop } | null;
  /** The milestones' names, on their islands. */
  labels: (Point & { group: string })[];
  compass: Prop;
}

export interface TrailScene extends SceneBase {
  style: 'trail';
  rivers: { d: string; width: number }[];
  bridges: Prop[];
  fields: { d: string; kind: number; rows: string }[];
  /** Lighter patches of grass. */
  meadows: string[];
  ponds: string[];
  mountains: Prop[];
  trees: Prop[];
  stones: Prop[];
  flowers: Prop[];
  /** Around each topic: cottages (kind 0, 1) and a barn (2). */
  houses: Prop[];
  /** Fences along stretches of road. */
  fences: string[];
  bushes: Prop[];
  /** A signpost where three roads or more meet. */
  signs: Prop[];
  /** Beside fields: a windmill (kind 0) or a barn (1). */
  farms: Prop[];
  /** Sheep (kind 0) and cows (1) on the meadows, facing left or right (angle −1, 1). */
  animals: Prop[];
  gate: Prop | null;
  compass: Prop;
}

export interface CircuitScene extends SceneBase {
  style: 'circuit';
  /** The board's outline. */
  board: Box;
  /** A chip for each region: its outline and pins. */
  packages: { box: Box; group?: string; name: string; pins: string }[];
  /** Small parts on the board: resistors, capacitors, vias. */
  parts: Prop[];
  vias: Prop[];
  holes: Prop[];
  /** Silk-screen text: a part's name. */
  silk: (Point & { text: string; size: number })[];
  port: Prop | null;
}

export interface PlotScene extends SceneBase {
  style: 'plot';
  /** The sheet of graph paper. */
  paper: Box;
  /** The coordinate axes through the start: how far each reaches, and where its ticks are. */
  axes: { origin: Point; x: [number, number]; y: [number, number]; ticksX: number[]; ticksY: number[] } | null;
  /** A set (dashed ellipse) around each milestone's topics, named like M₁. */
  sets: (Point & { rx: number; ry: number; group: string; name: string })[];
  /** Formulas pencilled where there is room. */
  formulas: (Point & { text: string; angle: number })[];
  /** Small figures: a right triangle (0), a circle with its radius (1), an angle (2), a parabola (3), a tangent (4). */
  figures: Prop[];
}

export interface SchematicScene extends SceneBase {
  style: 'schematic';
  /** The drawing sheet, and the border drawn inside it. */
  sheet: Box;
  border: Box;
  /** The border's zone marks: numbers along the top and bottom, letters down the sides. */
  zones: (Point & { text: string })[];
  /** The title block in the border's lower right corner. */
  titleBlock: Box;
  /** A dashed frame around each milestone's topics, as the editor frames a part of a circuit. */
  frames: { box: Box; group: string; name: string }[];
  /** Symbols on the wires' long straight runs: resistor (0), capacitor (1), inductor (2), diode (3); `angle` along the wire. */
  components: (Prop & { name: string; value: string; side: Point })[];
  /** Formulas written beside the circuit. */
  notes: (Point & { text: string })[];
  /** The voltage source where the circuit begins, its `angle` the way out. */
  source: Prop | null;
}

export type Scene = IslandScene | TrailScene | CircuitScene | PlotScene | SchematicScene;

/** Places on a grid of `cell` units over `box`, each moved a little at random off its point. */
export function jitteredGrid(box: Box, cell: number, next: () => number): Point[] {
  const points: Point[] = [];
  for (let y = box.y + cell / 2; y < box.y + box.height; y += cell)
    for (let x = box.x + cell / 2; x < box.x + box.width; x += cell) points.push({ x: x + (next() - 0.5) * cell * 0.9, y: y + (next() - 0.5) * cell * 0.9 });
  return points;
}

/**
 * How near a point is to the walks and the places on the map, cheaply: the walks' points sorted
 * into buckets of `bucket` units.
 */
export function clearance(walks: Walk[], places: Point[], bucket = 64) {
  const grid = new Map<string, Point[]>();
  const add = (p: Point) => {
    const key = `${Math.floor(p.x / bucket)}:${Math.floor(p.y / bucket)}`;
    (grid.get(key) ?? grid.set(key, []).get(key)!).push(p);
  };
  walks.forEach((w) => w.points.forEach(add));
  return {
    /** The distance to the nearest walk, up to `bucket`. */
    walk(p: Point): number {
      const [i, j] = [Math.floor(p.x / bucket), Math.floor(p.y / bucket)];
      let best = bucket;
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) for (const q of grid.get(`${i + di}:${j + dj}`) ?? []) best = Math.min(best, Math.hypot(p.x - q.x, p.y - q.y));
      return best;
    },
    /** The distance to the nearest place (a topic, an exam, the start), its label under it counted. */
    place(p: Point): number {
      return Math.min(Infinity, ...places.map((q) => Math.min(Math.hypot(p.x - q.x, p.y - q.y), Math.hypot(p.x - q.x, p.y - q.y - 46) + 8)));
    },
  };
}
