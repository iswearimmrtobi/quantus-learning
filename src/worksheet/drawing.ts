import type { Kirchhoff, KirchhoffMember, LearnerArrow, LearnerRequest, LearnerResult } from '@quantus/api';
import { GRID, type EditorElement, type Point } from '@quantus/circuit/model';
import { longestPiece, pointKey, wireSegments } from '@quantus/schematic/geometry';
import type { Face } from '@quantus/schematic/taps';
import type { Verdict } from './model';

/**
 * What the learner draws on the figure (A2, A3, A4): current and voltage arrows, voltages between
 * two points, junctions and loops. The engine reads it as the learner's conventions; the stations
 * check it against what the engine finds.
 */
export interface Drawing {
  /** On parts and wires, by the element's id; `forward` from its terminal `a` to `b`. */
  currents: LearnerArrow[];
  /** On parts. */
  voltages: LearnerArrow[];
  /** Between two points (drawing units), such as a frame's terminals, with their name. */
  spans: Span[];
  /** The points marked as junctions, drawing units, in the order marked. */
  junctions: Point[];
  loops: DrawnLoop[];
  /** A17: the part or wire tapped as the faulty one. */
  tapped?: string;
}

export interface Span {
  from: Point;
  to: Point;
  name: string;
}

/** A loop drawn in a mesh: the parts and wires around it, its turn, and where its arrow goes. */
export interface DrawnLoop {
  members: string[];
  clockwise: boolean;
  at: Point;
}

export const EMPTY_DRAWING: Drawing = { currents: [], voltages: [], spans: [], junctions: [], loops: [] };

/** The categories of a drawing a station asks for; the others come from the engine. */
export interface Asked {
  currents: boolean;
  voltages: boolean;
  loops: boolean;
}

/** A tap on an arrow's place: none → from `a` to `b` → back → none. */
export function cycleArrow(arrows: LearnerArrow[], id: string): LearnerArrow[] {
  const arrow = arrows.find((a) => a.id === id);
  if (!arrow) return [...arrows, { id, forward: true }];
  if (arrow.forward) return arrows.map((a) => (a.id === id ? { id, forward: false } : a));
  return arrows.filter((a) => a.id !== id);
}

/** A tap on a point: marked as a junction, or no longer. */
export function toggleJunction(junctions: Point[], point: Point): Point[] {
  const key = pointKey(point);
  return junctions.some((p) => pointKey(p) === key) ? junctions.filter((p) => pointKey(p) !== key) : [...junctions, point];
}

/** Where a loop's arrow goes in a face: its centre of area. */
export function centreOf(polygon: Point[]): Point {
  let [area, x, y] = [0, 0, 0];
  polygon.forEach((p, k) => {
    const q = polygon[(k + 1) % polygon.length];
    const cross = p.x * q.y - q.x * p.y;
    area += cross;
    x += (p.x + q.x) * cross;
    y += (p.y + q.y) * cross;
  });
  if (Math.abs(area) < 1e-9) return polygon[0];
  return { x: x / (3 * area), y: y / (3 * area) };
}

const sameMembers = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

/** A tap in a mesh: a loop turning clockwise → the other way → none. */
export function cycleLoop(loops: DrawnLoop[], face: Face): DrawnLoop[] {
  const loop = loops.find((l) => sameMembers(l.members, face.members));
  if (!loop) return [...loops, { members: face.members, clockwise: true, at: centreOf(face.polygon) }];
  if (loop.clockwise) return loops.map((l) => (l === loop ? { ...l, clockwise: false } : l));
  return loops.filter((l) => l !== loop);
}

const samePair = (span: Span, from: Point, to: Point) =>
  (pointKey(span.from) === pointKey(from) && pointKey(span.to) === pointKey(to)) || (pointKey(span.from) === pointKey(to) && pointKey(span.to) === pointKey(from));

/** A voltage arrow between two points: placed from the first to the second → turned → none. */
export function cycleSpan(spans: Span[], from: Point, to: Point, name: string): Span[] {
  const span = spans.find((s) => samePair(s, from, to));
  if (!span) return [...spans, { from, to, name }];
  if (pointKey(span.from) === pointKey(from)) return spans.map((s) => (s === span ? { ...s, from: to, to: from } : s));
  return spans.filter((s) => s !== span);
}

/**
 * The id the engine knows a wire's arrow by: the straight piece it is drawn beside, the longest
 * one of a wire with corners (`circuit/model.ts` `straightPieces` names them `W1#b1`, …).
 */
export function pieceId(element: EditorElement): string {
  if (element.kind !== 'wire' || !element.bends?.length) return element.id;
  const [a, b] = longestPiece(element);
  const k = wireSegments(element).findIndex(([p, q]) => pointKey(p) === pointKey(a) && pointKey(q) === pointKey(b));
  return k > 0 ? `${element.id}#b${k}` : element.id;
}

const grid = (p: Point) => ({ x: p.x / GRID, y: p.y / GRID });

/** The drawing as the engine's `learner` request, in the drawing's order. */
export function toLearnerRequest(drawing: Drawing, elements: EditorElement[]): LearnerRequest {
  const byId = new Map(elements.map((e) => [e.id, e]));
  return {
    currents: drawing.currents.map((a) => ({ id: byId.has(a.id) ? pieceId(byId.get(a.id)!) : a.id, forward: a.forward })),
    voltages: drawing.voltages,
    spans: drawing.spans.map((s) => ({ from: grid(s.from), to: grid(s.to), name: s.name })),
    loops: drawing.loops.map((l) => ({ members: l.members, clockwise: l.clockwise })),
  };
}

/**
 * The engine's own marks as a drawing: a current arrow on each branch where the editor draws it,
 * voltage arrows with the current at a resistor and from `+` to `−` at a source, its loops
 * clockwise. Used for what no station asks the learner to draw.
 */
export function engineDrawing(solution: Kirchhoff, elements: EditorElement[]): Omit<Drawing, 'spans' | 'junctions'> {
  const kind = (id: string) => elements.find((e) => e.id === id)?.kind;
  const currents: LearnerArrow[] = [];
  const voltages: LearnerArrow[] = [];
  for (const branch of solution.branches) {
    const parts = branch.members.filter((m) => !m.internal);
    const member = parts.find((m) => kind(m.id) === 'resistor') ?? parts.find((m) => m.id === branch.lead);
    if (member) currents.push({ id: member.id, forward: member.forward });
    for (const m of parts) voltages.push({ id: m.id, forward: kind(m.id) === 'voltageSource' ? true : kind(m.id) === 'currentSource' ? false : m.forward });
  }
  const loops = solution.loops.map((l) => ({ members: l.members.filter((m) => !m.internal).map((m) => m.id), clockwise: true, at: { x: l.anchor.x * GRID, y: l.anchor.y * GRID } }));
  return { currents, voltages, loops };
}

/** The learner's drawing, with the engine's marks for what they are not asked to draw. */
export function effectiveDrawing(drawing: Drawing, asked: Asked, engine: Omit<Drawing, 'spans' | 'junctions'> | null): Drawing {
  return {
    ...drawing,
    currents: asked.currents || !engine ? drawing.currents : engine.currents,
    voltages: asked.voltages || !engine ? drawing.voltages : engine.voltages,
    loops: asked.loops || !engine ? drawing.loops : engine.loops,
  };
}

/**
 * The marks the figure shows of `drawing`: the learner's own (`own`) and those the sheet gives,
 * never the engine's fill-ins for what no station asks (it works with them unseen), nor what the
 * editor draws itself as an aid (`aids`) where no station asks for it.
 */
export function shownMarks(drawing: Drawing, own: Drawing, asked: Asked, aids: { currentArrows: boolean; voltageArrows: boolean; loops: boolean }): Drawing {
  return {
    ...drawing,
    currents: aids.currentArrows && !asked.currents ? [] : own.currents,
    voltages: aids.voltageArrows && !asked.voltages ? [] : own.voltages,
    loops: aids.loops && !asked.loops ? [] : own.loops,
  };
}

/** Keys of the marks, as a check names the wrong ones. */
export const markKey = {
  current: (id: string) => `current:${id}`,
  voltage: (id: string) => `voltage:${id}`,
  span: (span: Span) => `span:${span.name}`,
  junction: (point: Point) => `junction:${pointKey(point)}`,
  loop: (loop: DrawnLoop) => `loop:${[...loop.members].sort().join()}`,
};

/** A problem a check found, by its text (`check.marks.<key>`), with a count where it has one. */
export interface Problem {
  key: 'notTaken' | 'conflict' | 'missingCurrent' | 'missingVoltage' | 'system' | 'missingSpan' | 'extraJunction' | 'missingJunction' | 'notALoop' | 'dependent' | 'tooFew';
  n?: number;
}

const verdictOf = (problems: Problem[], wrong: string[]): Verdict => (problems.length ? { kind: 'marks', problems, wrong } : { kind: 'right' });

/**
 * Pfeilsysteme: in the consumer system (Verbraucherzählpfeilsystem) current and voltage arrows
 * point the same way at a consumer and against each other at a source; in the generator system
 * (Erzeugerzählpfeilsystem) the other way round.
 */
export type ArrowSystem = 'consumer' | 'generator';

/** What A2 asks: current arrows, voltage arrows, both; and the voltages between frame terminals by name. */
export interface ArrowsAsked {
  currents: boolean;
  voltages: boolean;
  system: ArrowSystem;
  spans?: string[];
}

/**
 * The voltage arrows that fit the current arrows in `system`, one per part: `members` are the
 * parts of the branches, `forward` where the current runs through them from `a` to `b`.
 */
export function fittingVoltages(members: KirchhoffMember[], elements: EditorElement[], system: ArrowSystem): LearnerArrow[] {
  return members.map((m) => {
    const source = elements.find((e) => e.id === m.id)?.kind !== 'resistor';
    const together = source === (system === 'generator');
    return { id: m.id, forward: together ? m.forward : !m.forward };
  });
}

/**
 * A2: an arrow on every branch and part, none the engine cannot take, no two on a branch against
 * each other, and every voltage arrow with its current as the reference system has it.
 */
export function checkArrows(asked: ArrowsAsked, drawing: Drawing, learner: LearnerResult, elements: EditorElement[]): Verdict {
  const problems: Problem[] = [];
  const wrong: string[] = [];
  const add = (problem: Problem) => problems.some((p) => p.key === problem.key) || problems.push(problem);
  const branches = learner.branches.filter((b) => b.members.length > 0);
  if (asked.currents) {
    learner.currents.forEach((result, k) => {
      if (result.error) {
        wrong.push(markKey.current(drawing.currents[k].id));
        add({ key: 'notTaken' });
      }
    });
    for (const branch of branches) {
      if (!branch.conflict) continue;
      add({ key: 'conflict' });
      // The arrows against the branch's first one.
      for (const k of branch.arrows) if (learner.currents[k].name.startsWith('-')) wrong.push(markKey.current(drawing.currents[k].id));
    }
    const missing = branches.filter((b) => b.arrows.length === 0).length;
    if (missing) add({ key: 'missingCurrent', n: missing });
  }
  if (asked.voltages) {
    const parts = branches.flatMap((b) => b.members);
    learner.voltages.forEach((result, k) => {
      const arrow = drawing.voltages[k];
      if (result.error) {
        wrong.push(markKey.voltage(arrow.id));
        add({ key: 'notTaken' });
        return;
      }
      const member = parts.find((m) => m.id === arrow.id);
      if (!member) return;
      const source = elements.find((e) => e.id === arrow.id)?.kind !== 'resistor';
      // Same way as the current at a consumer in the consumer system, and so on.
      const together = source === (asked.system === 'generator');
      if ((arrow.forward === member.forward) !== together) {
        wrong.push(markKey.voltage(arrow.id));
        add({ key: 'system' });
      }
    });
    const missing = parts.filter((m) => !drawing.voltages.some((a) => a.id === m.id)).length;
    if (missing) add({ key: 'missingVoltage', n: missing });
    const spans = (asked.spans ?? []).filter((name) => !drawing.spans.some((s) => s.name === name)).length;
    if (spans) add({ key: 'missingSpan', n: spans });
  }
  return verdictOf(problems, wrong);
}

/** A3: every junction marked, nothing else; a junction marked at two of its points is fine. */
export function checkJunctions(junctions: Point[], learner: LearnerResult): Verdict {
  const problems: Problem[] = [];
  const wrong: string[] = [];
  const found = new Set<number>();
  for (const point of junctions) {
    const k = learner.junctions.findIndex((j) => j.points.some((p) => p.x * GRID === point.x && p.y * GRID === point.y));
    if (k < 0) wrong.push(markKey.junction(point));
    else found.add(k);
  }
  if (wrong.length) problems.push({ key: 'extraJunction', n: wrong.length });
  const missing = learner.junctions.length - found.size;
  if (missing) problems.push({ key: 'missingJunction', n: missing });
  return verdictOf(problems, wrong);
}

/** A4: every loop a loop, each independent of the ones before, and as many as needed. */
export function checkLoops(loops: DrawnLoop[], learner: LearnerResult): Verdict {
  const problems: Problem[] = [];
  const wrong: string[] = [];
  learner.loops.forEach((result, k) => {
    if (result.error) {
      wrong.push(markKey.loop(loops[k]));
      if (!problems.some((p) => p.key === 'notALoop')) problems.push({ key: 'notALoop' });
    } else if (!result.independent) {
      wrong.push(markKey.loop(loops[k]));
      if (!problems.some((p) => p.key === 'dependent')) problems.push({ key: 'dependent' });
    }
  });
  if (!learner.enough && !problems.length) problems.push({ key: 'tooFew', n: learner.needed });
  return verdictOf(problems, wrong);
}

/** A8: the sign of every term, `+` or `−`, by the term's index. */
export function checkSigns(terms: { minus: boolean }[], answer: Record<string, string>): Verdict {
  const wrong = terms.flatMap((term, k) => (answer[k] !== undefined && (answer[k] === '-') === term.minus ? [] : [String(k)]));
  return wrong.length ? { kind: 'some', wrong } : { kind: 'right' };
}
