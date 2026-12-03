import { BUILDS_ON } from './families';

/** A family on the map: its row (how deep it builds on others) and its place across, 0…1. */
export interface MapNode {
  family: string;
  row: number;
  x: number;
}

/** The map of a subject's families: a row per depth, a line from each family to one built on it. */
export interface MapLayout {
  nodes: MapNode[];
  /** From the family built on to the one that builds on it. */
  edges: [string, string][];
  rows: number;
}

/** Sweeps up and down the rows that order them by the places of their neighbours. */
const SWEEPS = 4;

/**
 * The map of `families` (in the catalogue's order): a family's row is one below the deepest it
 * builds on, the first row those that build on none. Only families in `families` count, so one
 * whose lesson is missing holds nothing up. Each row is then ordered by the mean place of the
 * families it is joined to in the row above and below, so lines stay short and seldom cross; a
 * tie keeps the catalogue's order.
 */
export function mapLayout(families: string[], buildsOn: Record<string, string[]> = BUILDS_ON): MapLayout {
  const known = new Set(families);
  const before = (family: string) => (buildsOn[family] ?? []).filter((b) => known.has(b) && b !== family);
  const depth = new Map<string, number>();
  const depthOf = (family: string, seen = new Set<string>()): number => {
    if (depth.has(family)) return depth.get(family)!;
    if (seen.has(family)) return 0;
    seen.add(family);
    const d = Math.max(-1, ...before(family).map((b) => depthOf(b, seen))) + 1;
    depth.set(family, d);
    return d;
  };
  families.forEach((family) => depthOf(family));

  const rows: string[][] = [];
  for (const family of families) (rows[depth.get(family)!] ??= []).push(family);
  const edges = families.flatMap((family) => before(family).map((b) => [b, family] as [string, string]));
  const catalogue = new Map(families.map((family, i) => [family, i]));

  const place = new Map<string, number>();
  const placeRow = (row: string[]) => row.forEach((family, i) => place.set(family, (i + 0.5) / row.length));
  rows.forEach(placeRow);
  const order = (row: string[], neighbours: (family: string) => string[]) => {
    const mean = (family: string) => {
      const near = neighbours(family);
      return near.length ? near.reduce((sum, n) => sum + place.get(n)!, 0) / near.length : place.get(family)!;
    };
    row.sort((a, b) => mean(a) - mean(b) || catalogue.get(a)! - catalogue.get(b)!);
    placeRow(row);
  };
  const parents = (family: string) => edges.filter(([, to]) => to === family).map(([from]) => from);
  const children = (family: string) => edges.filter(([from]) => from === family).map(([, to]) => to);
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    if (sweep % 2 === 0) for (const row of rows.slice(1)) order(row, parents);
    else for (const row of rows.slice(0, -1).reverse()) order(row, children);
  }

  return {
    nodes: rows.flatMap((row, r) => row.map((family) => ({ family, row: r, x: place.get(family)! }))),
    edges,
    rows: rows.length,
  };
}

/** How many pairs of lines cross on `layout` (lines between the same two rows only). */
export function crossings(layout: MapLayout): number {
  const node = new Map(layout.nodes.map((n) => [n.family, n]));
  const lines = layout.edges.map(([from, to]) => [node.get(from)!, node.get(to)!] as const);
  let count = 0;
  for (let i = 0; i < lines.length; i++)
    for (let j = i + 1; j < lines.length; j++) {
      const [a, b] = lines[i];
      const [c, d] = lines[j];
      if (a.row !== c.row || b.row !== d.row) continue;
      if ((a.x - c.x) * (b.x - d.x) < 0) count++;
    }
  return count;
}
