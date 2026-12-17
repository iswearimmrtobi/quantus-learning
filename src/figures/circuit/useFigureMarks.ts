import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, type Kirchhoff, type LearnerRequest } from '@quantus/api';
import { GRID, junctionPoint, terminals, toKirchhoffRequest, type EditorElement, type Point } from '@quantus/circuit/model';
import type { Frame } from '@quantus/schematic/frames';
import type { Aids } from '../../settings';
import {
  checkUnasked,
  EMPTY_DRAWING,
  effectiveDrawing,
  hasUnasked,
  unaskedDrawing,
  engineDrawing,
  shownMarks,
  toLearnerRequest,
  fittingVoltages,
  type Asked,
  type Drawing,
  type Problem,
} from '../../worksheet/drawing';
import { LOOP_R } from '@quantus/components/KirchhoffOverlay';
import { layMarks } from './LearnerMarks';
import { applyStroke, marksAlong, markAt, withoutMarks, type Tool } from '../../worksheet/gestures';
import type { ArrowSystem, Check, Station, Worksheet } from '../../worksheet/model';

export type { Tool } from '../../worksheet/gestures';

/** The tool a station that asks for marks on the figure starts with; none for the others. */
function toolFor(check: Check | undefined): Tool | null {
  switch (check?.type) {
    case 'arrows':
      return check.currents && !check.given?.length ? 'current' : 'voltage';
    case 'junctions':
      return 'junction';
    case 'loops':
      return 'loop';
    default:
      return null;
  }
}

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

/** The reference system of the sheet's arrow stations, on any level; else the consumer system. */
function systemOf(worksheet: Worksheet): ArrowSystem {
  const all = [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further];
  for (const s of all) if (s.check.type === 'arrows') return s.check.system;
  return 'consumer';
}

/** What is wrong in the learner's marks of kinds no station asks for: the problems, and the marks (by `markKey`). */
export interface Advice {
  problems: Problem[];
  wrong: ReadonlySet<string>;
  /** The reference system voltage arrows are judged in. */
  system: ArrowSystem;
}

const NO_ADVICE: Advice = { problems: [], wrong: new Set(), system: 'consumer' };

interface Options {
  worksheet: Worksheet;
  /** The stations shown, and the one to work on now. */
  stations: Station[];
  active: Station | undefined;
  aids: Aids;
  solution: Kirchhoff | null;
  /** The circuit as the figure shows it. */
  elements: EditorElement[];
  /** The frames of the figure: a voltage drawn between a frame's terminals is named by them. */
  frames: Frame[];
  /** The learner's marks as saved, to take the worksheet up again. */
  initial?: Drawing;
}

/**
 * The marks the learner draws on the figure (A2, A3, A4) and what the engine fills in for the
 * rest: the drawing sent with the circuit as the learner's conventions, what the figure draws of
 * it, the tools that draw it at any time, and the marks a check found wrong.
 */
export function useFigureMarks({ worksheet, stations, active, aids, solution, elements, frames, initial }: Options) {
  const [own, setOwn] = useState<Drawing>(() => initial ?? startingDrawing(worksheet));
  const [wrong, setWrong] = useState<ReadonlySet<string>>(new Set());
  const startTool = (check: Check | undefined) => (worksheet.ownTools ? null : toolFor(check));
  const [tool, setTool] = useState<Tool | null>(() => startTool(active?.check));

  const checks = stations.map((s) => s.check);
  const asked: Asked = useStable({
    currents: checks.some((c) => c.type === 'arrows' && c.currents),
    voltages: checks.some((c) => c.type === 'arrows' && c.voltages),
    junctions: checks.some((c) => c.type === 'junctions'),
    loops: checks.some((c) => c.type === 'loops'),
  });
  // The engine's own marks depend only on the circuit, not on the learner's part of the request.
  const engine = useStable(solution ? engineDrawing(solution, elements) : null);
  const drawing = useStable(effectiveDrawing(own, asked, engine));
  const learner: LearnerRequest = useStable(toLearnerRequest(drawing, elements));
  /** What the learner's overlay draws. */
  /**
   * The aids the figure draws: a kind's aid gives way once the learner has drawn a mark of that
   * kind, so the learner's own marks take the place of the editor's.
   */
  const figureAids: Aids = useStable({
    ...aids,
    currentArrows: aids.currentArrows && !own.currents.length,
    voltageArrows: aids.voltageArrows && !own.voltages.length && !own.spans.length,
    junctions: aids.junctions && !own.junctions.length,
    loops: aids.loops && !own.loops.length,
  });
  const drawn = useStable<Drawing>(shownMarks(drawing, own, asked, figureAids));

  // The marks of kinds no station asks for are judged as they are drawn, for what is wrong in them
  // only: a tip that does not count for the task.
  const [advice, setAdvice] = useState<Advice>(NO_ADVICE);
  const system = useMemo(() => systemOf(worksheet), [worksheet]);
  const solved = solution !== null;
  useEffect(() => {
    if (!solved || !hasUnasked(own, asked)) return setAdvice(NO_ADVICE);
    let current = true;
    const timer = window.setTimeout(() => {
      const judged = unaskedDrawing(own, engine);
      api.solveKirchhoff({ ...toKirchhoffRequest(elements), learner: toLearnerRequest(judged, elements) }).then(
        (result) => {
          if (!current) return;
          const verdict = result.learner ? checkUnasked(own, engine, asked, result.learner, elements, system) : null;
          setAdvice(verdict?.kind === 'marks' ? { problems: verdict.problems, wrong: new Set(verdict.wrong), system } : NO_ADVICE);
        },
        () => current && setAdvice(NO_ADVICE),
      );
    }, 150);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [own, asked, engine, elements, system, solved]);

  /** A change to the learner's marks; the marks it touches (`keys`) are no longer shown wrong. */
  const edit = useCallback((keys: string | string[], change: (d: Drawing) => Drawing) => {
    const touched = typeof keys === 'string' ? [keys] : keys;
    setOwn(change);
    setWrong((all) => {
      if (!touched.some((key) => all.has(key))) return all;
      const next = new Set(all);
      for (const key of touched) next.delete(key);
      return next;
    });
  }, []);

  const check: Check | undefined = active?.check;
  // A station that asks for marks takes up its tool, unless the sheet leaves it to the learner
  // (then none is chosen); the learner may choose another.
  useEffect(() => setTool(startTool(check)), [check]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The tools offered: all of them, but current arrows the sheet gives are not the learner's to change. */
  const givenCurrents = checks.some((c) => c.type === 'arrows' && !!c.given?.length);
  const tools: Tool[] = givenCurrents ? ['voltage', 'junction', 'loop', 'erase'] : ['current', 'voltage', 'junction', 'loop', 'erase'];
  const chosen = tool && tools.includes(tool) ? tool : null;

  /**
   * What a stroke with the chosen tool does on a circuit (the figure's, or the one the learner
   * builds in A27, whose parts the figure takes over): a click on a mark takes it away with any
   * tool, the eraser takes away all it passes over, else the tool draws.
   */
  const strokeOn = (on: EditorElement[], onFrames: Frame[]) => (stroke: Point[], radius: number) => {
    if (!chosen || !stroke.length) return;
    const laid = layMarks(own, on, null, 'en');
    const places = givenCurrents ? { ...laid, currents: [] } : laid;
    const click = stroke.every((p) => Math.hypot(p.x - stroke[0].x, p.y - stroke[0].y) <= radius);
    if (click || chosen === 'erase') {
      const hit = click ? markAt(places, stroke[0], radius, LOOP_R) : null;
      const keys = click ? (hit ? [hit] : []) : marksAlong(places, stroke, radius, LOOP_R);
      if (keys.length) return edit(keys, (d) => withoutMarks(d, keys));
      if (chosen === 'erase') return;
    }
    const done = applyStroke(chosen, stroke, radius, on, onFrames, own, (frame) => frameSpan(frame, on));
    if (done) edit(done.key, () => done.drawing);
  };
  const onStroke = strokeOn(elements, frames);

  /** Taps remain for A17 only: the part tapped as the faulty one, or let go by a tap again. */
  const taps = useMemo(() => {
    if (check?.type !== 'fault') return undefined;
    const pick = (element: EditorElement) => setOwn((d) => ({ ...d, tapped: d.tapped === element.id ? undefined : element.id }));
    return { part: pick, wire: pick };
  }, [check]);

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

  return { own, drawing, drawn, aids: figureAids, learner, taps, tools, strokeOn, wrong, setWrong, advice, tool: chosen, setTool, onStroke, showSolution };
}
