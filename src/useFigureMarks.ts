import { useCallback, useMemo, useState } from 'react';
import type { Kirchhoff, LearnerRequest } from '@quantus/api';
import { GRID, junctionPoint, terminals, type EditorElement, type Point } from '@quantus/circuit/model';
import type { Frame } from '@quantus/schematic/frames';
import type { Face } from '@quantus/schematic/taps';
import type { Aids } from './settings';
import {
  cycleArrow,
  cycleLoop,
  cycleSpan,
  EMPTY_DRAWING,
  effectiveDrawing,
  engineDrawing,
  markKey,
  toggleJunction,
  toLearnerRequest,
  fittingVoltages,
  type Asked,
  type Drawing,
} from './worksheet/drawing';
import type { Check, Station, Worksheet } from './worksheet/model';

/** Which arrows a tap on a part places in A2. */
export type Tool = 'current' | 'voltage';

/** The same value while its JSON stays the same, so that effects and memos do not run again. */
function useStable<T>(value: T): T {
  const key = JSON.stringify(value);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => value, [key]);
}

/** The current arrows an A2 station gives, in random directions, on the figure from the start. */
export function startingDrawing(worksheet: Worksheet): Drawing {
  const given = [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further].flatMap((s) => (s.check.type === 'arrows' ? (s.check.given ?? []) : []));
  return { ...EMPTY_DRAWING, currents: given };
}

/** The voltage arrow between a frame's two terminals: from the first to the second, named by them. */
export function frameSpan(frame: Frame, elements: EditorElement[]): { from: Point; to: Point; name: string } | null {
  if (frame.terminals.length !== 2) return null;
  const points = frame.terminals.map((t) => {
    const element = elements.find((e) => e.id === t.part);
    return element && Object.values(terminals(element))[t.pin];
  });
  if (!points[0] || !points[1]) return null;
  const [a, b] = frame.terminals.map((t) => t.name);
  return { from: points[0], to: points[1], name: a && b ? `U_{\\mathrm{${a}${b}}}` : `U_{\\mathrm{${frame.label}}}` };
}

interface Options {
  worksheet: Worksheet;
  /** The stations shown, and the one to work on now. */
  stations: Station[];
  active: Station | undefined;
  aids: Aids;
  solution: Kirchhoff | null;
  /** The circuit as the figure shows it. */
  elements: EditorElement[];
  /** The learner's marks as saved, to take the worksheet up again. */
  initial?: Drawing;
}

/**
 * The marks the learner draws on the figure (A2, A3, A4) and what the engine fills in for the
 * rest: the drawing sent with the circuit as the learner's conventions, what the figure draws of
 * it, the taps that change it while a station asks for it, and the marks a check found wrong.
 */
export function useFigureMarks({ worksheet, stations, active, aids, solution, elements, initial }: Options) {
  const [own, setOwn] = useState<Drawing>(() => initial ?? startingDrawing(worksheet));
  const [wrong, setWrong] = useState<ReadonlySet<string>>(new Set());
  const [tool, setTool] = useState<Tool>('current');
  /** The first point of a voltage arrow between two points, while the second is awaited. */
  const [pending, setPending] = useState<Point | null>(null);

  const checks = stations.map((s) => s.check);
  const asked: Asked = useStable({
    currents: checks.some((c) => c.type === 'arrows' && c.currents),
    voltages: checks.some((c) => c.type === 'arrows' && c.voltages),
    loops: checks.some((c) => c.type === 'loops'),
  });
  // The engine's own marks depend only on the circuit, not on the learner's part of the request.
  const engine = useStable(solution ? engineDrawing(solution, elements) : null);
  const drawing = useStable(effectiveDrawing(own, asked, engine));
  const learner: LearnerRequest = useStable(toLearnerRequest(drawing, elements));
  /** What the learner's overlay draws: not what the editor draws as an aid already. */
  const drawn = useStable<Drawing>({
    ...drawing,
    currents: aids.currentArrows && !asked.currents ? [] : drawing.currents,
    voltages: aids.voltageArrows && !asked.voltages ? [] : drawing.voltages,
    loops: aids.loops && !asked.loops ? [] : drawing.loops,
  });

  const edit = useCallback((key: string, change: (d: Drawing) => Drawing) => {
    setOwn(change);
    setWrong((all) => {
      if (!all.has(key)) return all;
      const next = new Set(all);
      next.delete(key);
      return next;
    });
  }, []);

  const check: Check | undefined = active?.check;
  const spanName = (count: number) => `U_{${String.fromCharCode(97 + count)}}`;
  const taps = useMemo(() => {
    if (!check) return undefined;
    switch (check.type) {
      case 'arrows': {
        const currents = check.currents && !check.given?.length && tool === 'current';
        const voltages = check.voltages && (tool === 'voltage' || !check.currents || !!check.given?.length);
        return {
          part: (element: EditorElement) => {
            if (currents) edit(markKey.current(element.id), (d) => ({ ...d, currents: cycleArrow(d.currents, element.id) }));
            else if (voltages) edit(markKey.voltage(element.id), (d) => ({ ...d, voltages: cycleArrow(d.voltages, element.id) }));
          },
          wire: (wire: EditorElement) => currents && edit(markKey.current(wire.id), (d) => ({ ...d, currents: cycleArrow(d.currents, wire.id) })),
          node: (point: Point) => {
            if (!voltages) return;
            if (!pending) return setPending(point);
            setPending(null);
            if (pending.x === point.x && pending.y === point.y) return;
            setOwn((d) => ({ ...d, spans: cycleSpan(d.spans, pending, point, spanName(d.spans.length)) }));
          },
        };
      }
      case 'junctions':
        return { node: (point: Point) => edit(markKey.junction(point), (d) => ({ ...d, junctions: toggleJunction(d.junctions, point) })) };
      case 'loops':
        return { face: (face: Face) => setOwn((d) => ({ ...d, loops: cycleLoop(d.loops, face) })) };
      case 'fault': {
        // A tap picks a part or wire; a tap on it again lets it go.
        const pick = (element: EditorElement) => setOwn((d) => ({ ...d, tapped: d.tapped === element.id ? undefined : element.id }));
        return { part: pick, wire: pick };
      }
      default:
        return undefined;
    }
  }, [check, tool, pending, edit]);

  /** A frame's label tapped while voltage arrows are drawn: the arrow between its terminals. */
  const tapFrame = (frame: Frame): boolean => {
    if (check?.type !== 'arrows' || !check.voltages || (check.currents && !check.given?.length && tool === 'current')) return false;
    const span = frameSpan(frame, elements);
    if (!span) return false;
    edit(`span:${span.name}`, (d) => ({ ...d, spans: cycleSpan(d.spans, span.from, span.to, span.name) }));
    return true;
  };

  /** The solution of a figure station shown: its marks as the engine has them. */
  const showSolution = (station: Station) => {
    if (!solution) return;
    const right = engineDrawing(solution, elements);
    switch (station.check.type) {
      case 'arrows': {
        const { system, currents, given } = station.check;
        // With the engine's current arrows, or with the ones given, the voltage arrows that fit.
        const own = currents && !given?.length;
        const members = (own ? solution.branches : (solution.learner?.branches ?? solution.branches)).flatMap((b) => b.members.filter((m) => !m.internal));
        setOwn((d) => ({ ...d, currents: own ? right.currents : d.currents, voltages: fittingVoltages(members, elements, system) }));
        break;
      }
      case 'junctions':
        setOwn((d) => ({
          ...d,
          junctions: solution.junctions.map((j) => junctionPoint(elements, { x: j.anchor.x * GRID, y: j.anchor.y * GRID })),
        }));
        break;
      case 'loops':
        setOwn((d) => ({ ...d, loops: right.loops }));
        break;
      case 'fault':
        setOwn((d) => ({ ...d, tapped: (station.check as { part: string }).part }));
        break;
    }
    setWrong(new Set());
  };

  return { own, drawing, drawn, learner, taps, tapFrame, wrong, setWrong, tool, setTool, pending, showSolution };
}
