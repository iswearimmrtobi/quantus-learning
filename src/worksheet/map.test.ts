import { describe, expect, it } from 'vitest';
import { ELECTRICAL, WORKSHEETS } from '../../content/electrical/subject';
import { crossings, mapLayout } from './map';

describe('mapLayout', () => {
  it('puts a family one row below the deepest it builds on', () => {
    const layout = mapLayout(['A', 'B', 'C', 'D'], { B: ['A'], C: ['A', 'B'], D: [] });
    const row = Object.fromEntries(layout.nodes.map((n) => [n.family, n.row]));
    expect(row).toEqual({ A: 0, B: 1, C: 2, D: 0 });
    expect(layout.rows).toBe(3);
    expect(layout.edges).toEqual([
      ['A', 'B'],
      ['A', 'C'],
      ['B', 'C'],
    ]);
  });

  it('leaves out families that have no lesson', () => {
    const layout = mapLayout(['A', 'C'], { B: ['A'], C: ['B'] });
    expect(layout.nodes.map((n) => n.row)).toEqual([0, 0]);
    expect(layout.edges).toEqual([]);
  });

  it('orders a row so its lines do not cross', () => {
    // Catalogue order would cross: A–D and B–C.
    const layout = mapLayout(['A', 'B', 'C', 'D'], { C: ['B'], D: ['A'] });
    expect(crossings(layout)).toBe(0);
  });

  it('maps every family of the catalogue, each below those it builds on, across 0…1', () => {
    const layout = mapLayout(WORKSHEETS.map((w) => w.family), ELECTRICAL.buildsOn);
    expect(layout.nodes.map((n) => n.family).sort()).toEqual(WORKSHEETS.map((w) => w.family).sort());
    const node = new Map(layout.nodes.map((n) => [n.family, n]));
    for (const [from, to] of layout.edges) expect(node.get(from)!.row, `${from} → ${to}`).toBeLessThan(node.get(to)!.row);
    for (const n of layout.nodes) expect(n.x > 0 && n.x < 1, n.family).toBe(true);
    expect(node.get('B0')!.row).toBe(0);
    expect(node.get('B1')!.row).toBe(1);
    expect(crossings(layout)).toBeLessThanOrEqual(1);
  });
});
