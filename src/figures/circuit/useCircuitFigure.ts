import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Kirchhoff } from '@quantus/api';
import type { EditorElement } from '@quantus/circuit/model';
import type { Frame } from '@quantus/schematic/frames';
import type { Carried } from '../../exam/carried';
import { onFigure } from '../../kinds/index';
import { changed } from '../../kinds/circuit/solve';
import type { Context } from '../../kinds/context';
import type { Localized } from '../../texts';
import { changesOf, chosenModels, withRightModels } from '../../worksheet/answers';
import type { Drawing } from '../../worksheet/drawing';
import { drawnFrames, DRAW_ID, filledDrawing, referenceFrames, type DrawnCircuit } from '../../worksheet/draw';
import type { Answer, Station, Verdict, Worksheet } from '../../worksheet/model';
import { partNames } from '../../worksheet/names';
import { renameParts } from '../../worksheet/rename';
import { isDone, type Layout, type Slot, type StationState, type View } from '../../worksheet/state';
import { circuitOf } from './figure';
import { useFigureMarks } from './useFigureMarks';

/**
 * The circuit figure of a worksheet (src/figures/circuit): the sheet as the learner's drawing (A27)
 * names its parts, the circuit shown with the models chosen, a change or a slider shown, a copy
 * tried out, and the marks drawn on it. A sheet without a circuit figure gets an empty circuit:
 * nothing to show, solve or mark.
 */

/** The sheet in the learner's part names once they drew its circuit (A27), and the frames of the figure. */
export function useCircuitSheet(written: Worksheet, states: Record<string, StationState>) {
  const drawState = states[DRAW_ID];
  /** The circuit the learner drew and how their parts pair with the sheet's, once it is right. */
  const drawnRight = drawState?.solved && drawState.verdict?.kind === 'right' ? { drawn: drawState.answer as DrawnCircuit, parts: drawState.verdict.parts ?? {}, points: drawState.verdict.points } : null;
  const worksheet = useMemo(() => (drawnRight ? renameParts(written, drawnRight.parts, drawnRight.points) : written), [written, drawnRight?.parts, drawnRight?.points]); // eslint-disable-line react-hooks/exhaustive-deps
  /** The frames of the figure: the learner's drawn ones, the right ones once the drawing's solution is seen, else the sheet's. */
  const sheetFrames = useMemo(
    () => (drawnRight ? drawnFrames(referenceFrames(written), drawnRight.drawn.frames) : drawState?.solutionShown ? referenceFrames(written) : (circuitOf(written)?.frames ?? [])),
    [written, drawnRight?.drawn, drawState?.solutionShown], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return { worksheet, drawnRight, sheetFrames };
}

/** The sheet with the drawing (A27) starting from `start`, an exam's earlier part. */
export function withDrawStart(worksheet: Worksheet, start: DrawnCircuit | null | undefined): Worksheet {
  const figure = circuitOf(worksheet);
  return start && figure ? { ...worksheet, figure: { ...figure, drawStart: start } } : worksheet;
}

interface Options {
  written: Worksheet;
  sheet: ReturnType<typeof useCircuitSheet>;
  saved: { elements?: EditorElement[]; drawing?: Drawing } | null;
  states: Record<string, StationState>;
  layout: Layout;
  slots: Slot[];
  /** The station to work on now. */
  active: Station | undefined;
  view: View;
  /** Texts in the learner's language, with their names for quantities. */
  local(text: Localized): string;
  learnerNames: Record<string, string>;
  /** In an exam: the learner's own earlier results carried into the circuit. */
  carried: Carried | null | undefined;
}

export function useCircuitFigure({ written, sheet: { worksheet, drawnRight, sheetFrames }, saved, states, layout, slots, active, view, local, learnerNames, carried: carriedIn }: Options) {
  const figure = circuitOf(written);
  const aids = view.aids;
  const [elements, setElements] = useState<EditorElement[]>(() => saved?.elements ?? figure?.circuit ?? []);
  const [solution, setSolution] = useState<Kirchhoff | null>(null);
  /** The station whose change the figure shows, once it is done (A7), or whose slider moves it (A19). */
  const [preview, setPreview] = useState<string | null>(null);
  /** Where each slider stands (A19), by station. */
  const [sliders, setSliders] = useState<Record<string, number>>({});
  /** While the figure shows a change, its solution is not the task's. */
  const previewing = useRef(false);
  const solved = useCallback((next: Kirchhoff | null) => {
    if (!previewing.current) setSolution(next);
  }, []);
  /** The frame whose label was tapped. */
  const [frame, setFrame] = useState<Frame | null>(null);
  /** The figure's frame and its size, which the drawing is fitted to. */
  const [figureBox, setFigureBox] = useState<HTMLDivElement | null>(null);
  const [figureSize, setFigureSize] = useState('');
  useEffect(() => {
    if (!figureBox || typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(([entry]) => setFigureSize(`${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`));
    observer.observe(figureBox);
    return () => observer.disconnect();
  }, [figureBox]);

  /** The figure's parts under the learner's names, by the part's id in the figure (theirs once they drew it). */
  const shownNamesKey = JSON.stringify(Object.fromEntries(Object.entries(partNames(written, learnerNames)).map(([part, name]) => [drawnRight?.parts[part] ?? part, name])));
  // Kept the same object while no name changes, so the figure's labels stay as they are.
  const shownNames = useMemo(() => JSON.parse(shownNamesKey) as Record<string, string>, [shownNamesKey]);
  /** From level 3 the figure shows once the learner has drawn the circuit (A27). */
  const toDraw = slots.some((slot) => slot.id === DRAW_ID && slot.station) && !isDone(states[DRAW_ID]);
  /** A27's editor: open from the start while the circuit is still to draw, closed by "Done", opened again from either side. */
  const [drawOpen, setDrawOpen] = useState(true);
  /** The models chosen in A1 stations, by the placeholder frame they fill. */
  const models = useMemo(() => chosenModels(worksheet, states), [worksheet, states]);
  /** The circuit as the figure shows it: with the models chosen in their frames. */
  const shown = useMemo(() => [...elements, ...[...models.values()].flatMap((m) => m.elements)], [elements, models]);
  const frames = useMemo(
    () =>
      sheetFrames.map((f) => {
        const model = models.get(f.id);
        const labelled = { ...f, label: local(f.label) };
        return model ? { ...labelled, members: model.elements.map((e) => e.id), terminals: model.terminals ?? f.terminals, closed: false, box: undefined } : labelled;
      }),
    [sheetFrames, local, models],
  );
  /** A placeholder still empty: the circuit cannot be solved yet. */
  const incomplete = sheetFrames.some((f) => f.closed && !f.members.length && !models.has(f.id));

  /** The change the figure shows, if it shows one. */
  const changes = useMemo(() => {
    const station = preview ? slots.find((slot) => slot.id === preview)?.station : null;
    if (station?.slider) {
      const { part, also = [], field, template, unit, start } = station.slider;
      const value = sliders[station.id] ?? start;
      return [part, ...also].map((id) => ({ part: id, set: { [field]: template ? template.replaceAll('{x}', String(value)) : `${value}${unit}` } }));
    }
    return station ? changesOf(station.check) : null;
  }, [preview, slots, sliders]);
  /**
   * Ausprobieren: a copy of the circuit the learner changes freely, or null. The task, its
   * solution and every check stay with the worksheet's own circuit.
   */
  const [trying, setTrying] = useState<EditorElement[] | null>(null);
  /** The figure shows something else than the task: a change worked out, or a copy tried out. */
  const apart = changes !== null || trying !== null;
  previewing.current = apart;
  const elementsShown = useMemo(() => trying ?? (changes ? changed(shown, changes) : shown), [trying, changes, shown]);
  /**
   * Trying out shows the values at the parts, so it would give the answers away: it is offered
   * once the parts are worked through, or with the working on, never on the exam level; and it
   * needs a whole circuit.
   */
  const partsDone = layout.parts.every((part) => part.slots.every((slot) => !slot.station || isDone(states[slot.id])));
  const offerTry = view.level !== 4 && !incomplete && !changes;
  const canTry = offerTry && (partsDone || aids.working);
  const offered = useMemo(() => slots.flatMap((slot) => (slot.station ? [slot.station] : [])), [slots]);
  const marks = useFigureMarks({ worksheet, stations: offered, active, aids, solution, elements: shown, frames, initial: saved?.drawing });

  /** The earlier results carried, set on the learner's own parts once they drew the circuit. */
  const carriedKey = JSON.stringify(carriedIn ? { ...carriedIn, changes: carriedIn.changes.map((c) => ({ ...c, part: drawnRight?.parts[c.part] ?? c.part })) } : null);
  const carried = useMemo(() => JSON.parse(carriedKey) as Carried | null, [carriedKey]);
  /** What the stations are checked against on the figure. */
  const context = useMemo<Pick<Context, 'elements' | 'solution' | 'drawing' | 'carried'>>(
    () => ({ elements: shown, solution, drawing: marks.drawing, carried }),
    [shown, solution, marks.drawing, carried],
  );

  /** The right circuit becomes the figure, as when the drawing's solution is seen. */
  const showRightCircuit = () => setElements(withRightModels(written));

  return {
    figure,
    elements,
    context,
    marks,
    /** The marks the context needs a solution for are not there yet. */
    waits: (station: Station) => onFigure(station.check) && !solution,
    figureMarks: { tools: marks.tools, tool: marks.tool, setTool: marks.setTool, own: marks.own, wrong: marks.wrong, strokeOn: marks.strokeOn },
    /** What a step of the learner resets: the figure goes back to the task. */
    reset() {
      setFrame(null);
      setPreview(null);
    },
    /** A station checked: the circuit drawn right becomes the figure; marks found wrong are shown. */
    checked(slot: Slot, answer: Answer, verdict: Verdict) {
      if (slot.id === DRAW_ID && verdict.kind === 'right' && slot.station?.check.type === 'draw') setElements(filledDrawing((answer as DrawnCircuit).elements, slot.station.check, verdict.parts ?? {}));
      if (slot.station && onFigure(slot.station.check)) marks.setWrong(new Set(verdict.kind === 'marks' ? verdict.wrong : []));
    },
    /** A station solved by the test tools. */
    solvedByTools(id: string, station: Station) {
      if (id === DRAW_ID) showRightCircuit();
      if (onFigure(station.check)) marks.showSolution(station);
    },
    /** A station's solution seen. */
    solutionShown(slot: Slot) {
      if (slot.id === DRAW_ID) showRightCircuit();
      if (slot.station) marks.showSolution(slot.station);
    },
    /** A27's editor, kept by the sheet so the figure can open it too. */
    editorOf: (slot: Slot) => (slot.id === DRAW_ID ? { open: drawOpen && toDraw, onOpen: setDrawOpen } : undefined),
    preview,
    togglePreview(id: string) {
      setPreview((open) => (open === id ? null : id));
      setFrame(null);
    },
    sliders,
    /** A slider moved: the figure follows it. */
    slide(id: string, value: number) {
      setSliders((all) => ({ ...all, [id]: value }));
      setPreview(id);
      setFrame(null);
    },
    view: {
      setFigureBox,
      figureSize,
      toDraw,
      openDrawing: () => setDrawOpen(true),
      trying,
      setTrying,
      shown,
      changes,
      apart,
      offerTry,
      canTry,
      elementsShown,
      incomplete,
      frames,
      frame,
      setFrame,
      shownNames,
      solved,
      onChange: (next: EditorElement[]) => (trying ? setTrying(next) : !changes && setElements((own) => next.filter((e) => own.some((o) => o.id === e.id)))),
      slider: !!(preview && slots.find((slot) => slot.id === preview)?.station?.slider),
    },
  };
}

export type CircuitFigureState = ReturnType<typeof useCircuitFigure>;
