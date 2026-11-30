import { useEffect, useMemo, useState } from 'react';
import { api, ApiError, type Kirchhoff } from '@quantus/api';
import { CircuitEditor } from '@quantus/circuit/CircuitEditor';
import { GRID, IDEAL_FIELDS, junctionPoint, SHOWN, toKirchhoffRequest, type EditorElement, type EditorKind, type Shown } from '@quantus/circuit/model';
import { currentArrows, KirchhoffOverlay, overlayLabels, overlayReserved, voltageArrows, type Hover } from '@quantus/components/KirchhoffOverlay';
import { KirchhoffWorking } from '@quantus/components/KirchhoffWorking';
import type { Aids } from './settings';
import { useLearnT } from './texts';

const PALETTE: EditorKind[] = ['voltageSource', 'currentSource', 'resistor', 'wire'];

interface Props {
  elements: EditorElement[];
  onChange(next: EditorElement[]): void;
  aids: Aids;
  language: string;
  /** Every new solution, or null while there is none; the lesson checks answers against it. */
  onSolved(solution: Kirchhoff | null): void;
}

/**
 * The Quantus circuit editor with the Kirchhoff working, like the desktop's Kirchhoff mode, but
 * only with the aids the settings leave on: junctions, current and voltage arrows, loops.
 */
export function LearnCircuit({ elements, onChange, aids, language, onSolved }: Props) {
  const t = useLearnT();
  const [solution, setSolution] = useState<Kirchhoff | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [hover, setHover] = useState<Hover>(null);
  const [shown, setShown] = useState<Shown>({ ...SHOWN, voltage: false, current: false });

  const request = useMemo(() => toKirchhoffRequest(elements), [elements]);

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      if (request.elements.length === 0) {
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
  }, [request, language]);

  useEffect(() => onSolved(solution), [solution, onSolved]);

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
    return {
      drawn,
      junctions,
      arrows,
      voltages,
      labels: overlayLabels(drawn, junctions, arrows),
      reserved: overlayReserved(drawn, [...arrows, ...voltages]),
    };
  }, [solution, elements, aids]);

  const highlight = useMemo(
    () => (hover?.kind === 'loop' && aids.loops ? solution?.loops[hover.index]?.members.map((m) => m.id) : undefined),
    [hover, solution, aids.loops],
  );

  const flip = (lead: string) => onChange(elements.map((e) => (e.id === lead ? { ...e, reversed: !e.reversed } : e)));

  return (
    <CircuitEditor
      elements={elements}
      onChange={onChange}
      palette={PALETTE}
      fields={IDEAL_FIELDS}
      // The values at the parts would give the answers away; they show with the working only.
      results={aids.working ? solution?.elements : undefined}
      overlay={
        marks && (
          <KirchhoffOverlay
            solution={marks.drawn}
            junctions={marks.junctions}
            arrows={marks.arrows}
            voltages={marks.voltages}
            hover={hover}
            onHover={setHover}
            onFlip={flip}
          />
        )
      }
      labels={marks?.labels}
      reserved={marks?.reserved}
      highlight={highlight}
      failure={failure ?? solution?.error}
      below={
        <section className="kirchhoff-working learn-working">
          {aids.working ? (
            <KirchhoffWorking solution={solution} failure={failure} empty={elements.length === 0} stepsHidden={false} hover={hover} onHover={setHover} />
          ) : (
            <p className="learn-muted">{t('working.hidden')}</p>
          )}
        </section>
      }
      shown={shown}
      onShownChange={setShown}
    />
  );
}
