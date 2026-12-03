import { describe, expect, it } from 'vitest';
import type { Point } from '@quantus/circuit/model';
import { ladder, part, series } from '../generate/circuit';
import { EMPTY_DRAWING, type Drawing } from './drawing';
import { applyStroke, markAt, marksAlong, withoutMarks, type MarkPlaces, type Tool } from './gestures';

/** V1 and R1 down the left (x 0), R3 in the middle (x 200), V2 and R2 down the right (x 400); y 0 to 220. */
const { elements } = ladder([
  series([part({ id: 'V1', kind: 'voltageSource', u: '12V' }), part({ id: 'R1', kind: 'resistor', r: '1k\\Omega' })]),
  part({ id: 'R3', kind: 'resistor', r: '2k\\Omega' }),
  series([part({ id: 'V2', kind: 'voltageSource', u: '9V' }), part({ id: 'R2', kind: 'resistor', r: '2k\\Omega' })]),
]);

const RADIUS = 8;
const stroke = (tool: Tool, points: Point[], drawing: Drawing = EMPTY_DRAWING) => applyStroke(tool, points, RADIUS, elements, [], drawing, () => null);
/** A drag in a straight line, as the pointer reports it on the way. */
const line = (from: Point, to: Point): Point[] => Array.from({ length: 9 }, (_, k) => ({ x: from.x + ((to.x - from.x) * k) / 8, y: from.y + ((to.y - from.y) * k) / 8 }));
/** A circle round `centre`, clockwise on the screen (y down) or not. */
const circle = (centre: Point, r: number, clockwise: boolean): Point[] =>
  Array.from({ length: 24 }, (_, k) => {
    const angle = ((clockwise ? 1 : -1) * 2 * Math.PI * k) / 24;
    return { x: centre.x + r * Math.cos(angle), y: centre.y + r * Math.sin(angle) };
  });

describe('current arrows', () => {
  it('point the way they are drawn along a part, and a click takes them away', () => {
    const down = stroke('current', line({ x: 0, y: 160 }, { x: 0, y: 200 }))!;
    expect(down.drawing.currents).toEqual([{ id: 'R1', forward: true }]);
    expect(down.key).toBe('current:R1');
    const up = stroke('current', line({ x: 0, y: 200 }, { x: 0, y: 160 }), down.drawing)!;
    expect(up.drawing.currents).toEqual([{ id: 'R1', forward: false }]);
    expect(stroke('current', [{ x: 0, y: 180 }], up.drawing)!.drawing.currents).toEqual([]);
  });

  it('go on wires too, and nothing happens off the circuit', () => {
    expect(stroke('current', line({ x: 50, y: 0 }, { x: 150, y: 0 }))!.drawing.currents).toEqual([{ id: 'W4', forward: true }]);
    expect(stroke('current', line({ x: 100, y: 100 }, { x: 120, y: 100 }))).toBeNull();
    expect(stroke('current', [{ x: 0, y: 180 }])).toBeNull();
  });
});

describe('voltage arrows', () => {
  it('between the two pins of a part are that part’s', () => {
    const drawn = stroke('voltage', line({ x: 0, y: 220 }, { x: 0, y: 140 }))!;
    expect(drawn.drawing.voltages).toEqual([{ id: 'R1', forward: false }]);
    expect(drawn.drawing.spans).toEqual([]);
  });

  it('along a part’s body are that part’s, and a click on it takes it away', () => {
    const drawn = stroke('voltage', line({ x: 4, y: 160 }, { x: 4, y: 200 }))!;
    expect(drawn.drawing.voltages).toEqual([{ id: 'R1', forward: true }]);
    expect(stroke('voltage', [{ x: 4, y: 180 }], drawn.drawing)!.drawing.voltages).toEqual([]);
  });

  it('between other points are a voltage between them, named in turn and taken away by a click on an end', () => {
    const a = stroke('voltage', line({ x: 0, y: 0 }, { x: 200, y: 220 }))!;
    expect(a.drawing.spans).toEqual([{ from: { x: 0, y: 0 }, to: { x: 200, y: 220 }, name: 'U_{a}' }]);
    const b = stroke('voltage', line({ x: 200, y: 0 }, { x: 400, y: 220 }), a.drawing)!;
    expect(b.drawing.spans.map((s) => s.name)).toEqual(['U_{a}', 'U_{b}']);
    // Drawn the other way, the same voltage turns and keeps its name.
    const turned = stroke('voltage', line({ x: 200, y: 220 }, { x: 0, y: 0 }), b.drawing)!;
    expect(turned.drawing.spans[0]).toEqual({ from: { x: 200, y: 220 }, to: { x: 0, y: 0 }, name: 'U_{a}' });
    expect(stroke('voltage', [{ x: 0, y: 0 }], turned.drawing)!.drawing.spans.map((s) => s.name)).toEqual(['U_{b}']);
  });
});

describe('junctions', () => {
  it('are marked by a click on a point and unmarked by another', () => {
    const marked = stroke('junction', [{ x: 202, y: 2 }])!;
    expect(marked.drawing.junctions).toEqual([{ x: 200, y: 0 }]);
    expect(stroke('junction', [{ x: 200, y: 0 }], marked.drawing)!.drawing.junctions).toEqual([]);
    expect(stroke('junction', [{ x: 100, y: 100 }])).toBeNull();
  });
});

describe('loops', () => {
  it('turn as the circle is drawn in a mesh, and a click in it takes it away', () => {
    const left = stroke('loop', circle({ x: 100, y: 110 }, 40, true))!;
    expect(left.drawing.loops).toHaveLength(1);
    expect([...left.drawing.loops[0].members].sort()).toEqual(['R1', 'R3', 'V1', 'W1', 'W3', 'W4', 'W5']);
    expect(left.drawing.loops[0].clockwise).toBe(true);
    const turned = stroke('loop', circle({ x: 100, y: 110 }, 40, false), left.drawing)!;
    expect(turned.drawing.loops.map((l) => l.clockwise)).toEqual([false]);
    const both = stroke('loop', circle({ x: 300, y: 110 }, 40, true), turned.drawing)!;
    expect(both.drawing.loops).toHaveLength(2);
    expect(stroke('loop', [{ x: 100, y: 110 }], both.drawing)!.drawing.loops).toEqual([both.drawing.loops[1]]);
  });

  it('go round several meshes when the circle takes in their middles', () => {
    const outer = stroke('loop', circle({ x: 200, y: 110 }, 160, true))!;
    expect(outer.drawing.loops).toHaveLength(1);
    expect(outer.drawing.loops[0].members.filter((id) => !id.startsWith('W')).sort()).toEqual(['R1', 'R2', 'V1', 'V2']);
    const mesh = stroke('loop', circle({ x: 100, y: 110 }, 40, false), outer.drawing)!;
    expect(mesh.drawing.loops).toHaveLength(2);
  });

  it('need a circle, not a line', () => {
    expect(stroke('loop', line({ x: 60, y: 110 }, { x: 140, y: 110 }))).toBeNull();
  });
});

describe('erasing', () => {
  const places: MarkPlaces = {
    currents: [{ key: 'current:R1', from: { x: -10, y: 170 }, to: { x: -10, y: 190 } }],
    voltages: [{ key: 'voltage:R1', from: { x: 14, y: 190 }, to: { x: 14, y: 170 } }],
    spans: [],
    junctions: [{ key: 'junction:200,0', point: { x: 200, y: 0 } }],
    loops: [{ key: 'loop:R1,R3,V1,W1,W3,W4,W5', at: { x: 100, y: 110 } }],
  };
  const drawing: Drawing = {
    ...EMPTY_DRAWING,
    currents: [{ id: 'R1', forward: true }],
    voltages: [{ id: 'R1', forward: false }],
    junctions: [{ x: 200, y: 0 }],
    loops: [{ members: ['W4', 'R3', 'W3', 'W5', 'R1', 'W1', 'V1'], clockwise: true, at: { x: 100, y: 110 } }],
  };

  it('finds the mark under the pointer: on an arrow itself, a junction, anywhere in a loop’s circle', () => {
    expect(markAt(places, { x: -12, y: 180 }, RADIUS, 14)).toBe('current:R1');
    expect(markAt(places, { x: 15, y: 175 }, RADIUS, 14)).toBe('voltage:R1');
    expect(markAt(places, { x: 203, y: 2 }, RADIUS, 14)).toBe('junction:200,0');
    expect(markAt(places, { x: 104, y: 112 }, RADIUS, 14)).toBe('loop:R1,R3,V1,W1,W3,W4,W5');
    expect(markAt(places, { x: 300, y: 110 }, RADIUS, 14)).toBeNull();
  });

  it('finds a loop along its mesh on its line, not in the middle', () => {
    const outline = [
      { x: 32, y: 32 },
      { x: 168, y: 32 },
      { x: 168, y: 168 },
      { x: 32, y: 168 },
    ];
    const along: MarkPlaces = { ...places, currents: [], voltages: [], loops: [{ key: 'loop:x', at: { x: 100, y: 100 }, shape: { outline } }] };
    expect(markAt(along, { x: 100, y: 36 }, RADIUS, 14)).toBe('loop:x');
    expect(markAt(along, { x: 100, y: 100 }, RADIUS, 14)).toBeNull();
  });

  it('takes away every mark a stroke passes over', () => {
    const keys = marksAlong(places, line({ x: -20, y: 180 }, { x: 20, y: 180 }), RADIUS, 14);
    expect(keys.sort()).toEqual(['current:R1', 'voltage:R1']);
    const left = withoutMarks(drawing, keys);
    expect(left.currents).toEqual([]);
    expect(left.voltages).toEqual([]);
    expect(left.junctions).toHaveLength(1);
    expect(withoutMarks(left, ['junction:200,0', 'loop:R1,R3,V1,W1,W3,W4,W5'])).toMatchObject({ junctions: [], loops: [] });
  });
});
