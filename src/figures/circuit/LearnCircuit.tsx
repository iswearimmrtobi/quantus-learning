import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError, type Kirchhoff, type LearnerRequest } from '@quantus/api';
import { CircuitEditor } from '@quantus/circuit/CircuitEditor';
import { GRID, IDEAL_FIELDS, junctionPoint, SHOWN, toKirchhoffRequest, type EditorElement, type Shown } from '@quantus/circuit/model';
import { currentArrows, KirchhoffOverlay, loopShapes, overlayLabels, overlayReserved, voltageArrows, type Hover } from '@quantus/components/KirchhoffOverlay';
import { KirchhoffWorking } from '@quantus/components/KirchhoffWorking';
import type { Frame } from '@quantus/schematic/frames';
import type { Face } from '@quantus/schematic/taps';
import { DrawLayer } from './DrawLayer';
import { useShownElements, withWritten } from './shownValues';
import { LearnerMarks, layMarks, marksLabels, marksReserved } from './LearnerMarks';
import type { Aids } from '../../settings';
import type { Drawing } from '../../worksheet/drawing';
import type { Tool } from '../../worksheet/gestures';
import { useLearnT, type LearnKey } from '../../texts';
import type { Advice } from './useFigureMarks';

/**
 * The figure is the Quantus editor without its palette and status bar, not editable: its zoom
 * controls and the wheel zoom it, a right drag moves it, "Fit" shows it whole again.
 */
const FIGURE = { palette: true, zoom: false, status: true, shown: true };

interface Props {
  elements: EditorElement[];
  onChange(next: EditorElement[]): void;
  aids: Aids;
  language: string;
  /** Every new solution, or null while there is none; the lesson checks answers against it. */
  onSolved(solution: Kirchhoff | null): void;
  /** Frames around the parts that model one real thing. */
  frames: Frame[];
  /** A frame tapped on its label. */
  onTapFrame(frame: Frame): void;
  /** Says what the figure shows now, under it. */
  caption?: ReactNode;
  /** A placeholder frame is still empty: nothing to solve, and no failure to show. */
  incomplete?: boolean;
  /** The values at the parts are shown whatever the aids say, as for a change once worked out. */
  values?: boolean;
  /** Parts marked, such as the ones a change touched. */
  marked?: string[];
  /** The learner's conventions, sent with the circuit: the solution's `learner` writes the rules in them. */
  learner?: LearnerRequest;
  /** The learner's marks to draw, and those a check found wrong. */
  drawing?: Drawing;
  wrong?: ReadonlySet<string>;
  /** What is wrong in the learner's marks of kinds no station asks for: drawn amber, told under the figure as a tip. */
  advice?: Advice;
  /** Taps on the figure, while a station asks for marks on it. */
  taps?: {
    part?(element: EditorElement): void;
    wire?(wire: EditorElement): void;
    face?(face: Face): void;
    node?(point: { x: number; y: number }): void;
  };
  /** A tool chosen: strokes on the figure draw with it, and taps are not taken. */
  draw?: { tool: Tool; onStroke(stroke: { x: number; y: number }[], radius: number): void };
  /** The size of the figure's frame: when it changes, the drawing is fitted to it again. */
  frameSize?: string;
  /** The names parts are shown under instead of their ids (LaTeX), by id: the learner's. */
  partNames?: Record<string, string>;
  /** Parts may be moved, changed in their inspector and taken out (Ausprobieren, on a copy). */
  editable?: boolean;
  /** Without the working and the note that it is hidden, as a figure of the book. */
  noWorking?: boolean;
}

const NONE: ReadonlySet<string> = new Set();

/**
 * The lesson's figure: the Quantus circuit editor in its embedded mode, with the Kirchhoff marks
 * the settings leave on (junctions, current and voltage arrows, loops) and the working below.
 */
export function LearnCircuit({ elements, onChange, aids, language, onSolved, frames, onTapFrame, caption, incomplete, values, marked, learner, drawing, wrong = NONE, advice, taps, draw, frameSize, partNames, editable = false, noWorking = false }: Props) {
  const t = useLearnT();
  const [solution, setSolution] = useState<Kirchhoff | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [hover, setHover] = useState<Hover>(null);
  /** The learner's own loop pointed at, by its index. */
  const [ownHover, setOwnHover] = useState<number | null>(null);
  const [shown, setShown] = useState<Shown>({ ...SHOWN, voltage: false, current: false });

  // Values shown at the parts are rounded to four digits, as a slider's make long decimals.
  const request = useMemo(() => ({ ...toKirchhoffRequest(elements), learner, ...(values ? { precision: 4 } : {}) }), [elements, learner, values]);

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      if (request.elements.length === 0 || incomplete) {
        setSolution(null);
        setFailure(null);
        return;
      }
      api.solveKirchhoff(request).then(
        (solved) => current && (setSolution(solved), setFailure(null)),
        (error) => current && (setSolution(null), setFailure(error instanceof ApiError ? error.message : String(error))),
      );
    }, 60);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [request, language, incomplete]);

  useEffect(() => onSolved(solution), [solution, onSolved]);

  // Fitted until zoomed: the editor shows the drawing whole whenever it or its labels move, until
  // the learner zooms. It is shown whole again, a zoom of the learner's undone, when the frame
  // changes size, the drawing changes (a model fills a frame, a change is shown) or the values at
  // the parts come or go.
  const layout = useMemo(
    () => JSON.stringify([elements.map((e) => [e.id, e.x, e.y, e.x2, e.y2, e.rotation]), frames.map((f) => [f.id, f.members, f.closed])]),
    [elements, frames],
  );
  const [fitKey, setFitKey] = useState(0);
  useEffect(() => setFitKey((k) => k + 1), [layout, frameSize, values, editable]);

  const marks = useMemo(() => {
    if (!solution) return null;
    const junctions = aids.junctions
      ? solution.junctions.map((junction, index) => ({
          index,
          point: junctionPoint(elements, { x: junction.anchor.x * GRID, y: junction.anchor.y * GRID }),
        }))
      : [];
    const arrows = aids.currentArrows ? currentArrows(solution, elements) : [];
    const voltages = aids.voltageArrows ? voltageArrows(solution, elements) : [];
    // The overlay draws a loop for each of the solution's; without the aid it gets none.
    const drawn: Kirchhoff = aids.loops ? solution : { ...solution, loops: [] };
    const loops = loopShapes(drawn, elements);
    const own = drawing ? layMarks(drawing, elements, solution.learner, language) : null;
    return {
      drawn,
      loops,
      junctions,
      arrows,
      voltages,
      own,
      labels: [...overlayLabels(drawn, junctions, arrows), ...(own ? marksLabels(own) : [])],
      reserved: [...overlayReserved(drawn, [...arrows, ...voltages], loops), ...(own ? marksReserved(own) : [])],
    };
  }, [solution, elements, aids, drawing, language]);

  const highlight = useMemo(
    () => {
      if (hover?.kind === 'loop' && aids.loops) return solution?.loops[hover.index]?.members.map((m) => m.id);
      if (ownHover !== null && drawing?.loops[ownHover]) return drawing.loops[ownHover].members;
      return marked;
    },
    [hover, ownHover, solution, aids.loops, drawing, marked],
  );

  const partName = useCallback((element: EditorElement) => partNames?.[element.id] ?? null, [partNames]);

  // Values written exactly for the engine show rounded; the editor's own, while it is edited, as typed.
  const shownElements = useShownElements(elements, language, !editable);
  const change = (next: EditorElement[]) => onChange(editable ? next : withWritten(next, elements, shownElements));

  const flip = (lead: string) => onChange(elements.map((e) => (e.id === lead ? { ...e, reversed: !e.reversed } : e)));

  return (
    <CircuitEditor
      elements={shownElements}
      onChange={change}
      hide={FIGURE}
      fitKey={fitKey}
      follow
      readOnly={!editable}
      frames={frames}
      onTapFrame={onTapFrame}
      partName={partName}
      fields={IDEAL_FIELDS}
      // The values at the parts would give the answers away; they show with the working only.
      results={aids.working || values ? solution?.elements : undefined}
      onTapPart={draw ? undefined : taps?.part}
      onTapWire={draw ? undefined : taps?.wire}
      onTapFace={draw ? undefined : taps?.face}
      onTapNode={draw ? undefined : taps?.node}
      overlay={
        <>
          {marks && (
            <>
              <KirchhoffOverlay
                solution={marks.drawn}
                loops={marks.loops}
                junctions={marks.junctions}
                arrows={marks.arrows}
                voltages={marks.voltages}
                hover={hover}
                onHover={setHover}
                onFlip={flip}
              />
              {marks.own && <LearnerMarks laid={marks.own} wrong={wrong} advice={advice?.wrong} hover={draw ? null : ownHover} onHover={setOwnHover} />}
            </>
          )}
          {draw && <DrawLayer tool={draw.tool} onStroke={draw.onStroke} />}
        </>
      }
      labels={marks?.labels}
      reserved={marks?.reserved}
      highlight={highlight}
      failure={failure ?? solution?.error}
      below={
        <section className="kirchhoff-working learn-working">
          {caption && <p className="learn-caption">{caption}</p>}
          {advice && advice.problems.length > 0 && (
            <p className="learn-advice" role="status">
              {[
                t('advice.lead'),
                ...advice.problems.map((p) =>
                  t((p.key === 'system' ? `advice.system.${advice.system}` : `advice.${p.key}${p.n === 1 ? '.one' : ''}`) as LearnKey, { n: String(p.n ?? '') }),
                ),
              ].join(' ')}
            </p>
          )}
          {(failure ?? solution?.error) && <p className="learn-failure">{failure ?? solution?.error}</p>}
          {noWorking ? null : aids.working ? (
            <KirchhoffWorking solution={solution} failure={failure} empty={elements.length === 0} stepsHidden={false} hover={hover} onHover={setHover} />
          ) : (
            <p className="learn-muted">{t('working.hidden')}</p>
          )}
        </section>
      }
      shown={values ? { ...shown, voltage: true, current: true } : shown}
      onShownChange={setShown}
    />
  );
}
