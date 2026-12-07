import { useMemo, useState } from 'react';
import { CircuitEditor } from '@quantus/circuit/CircuitEditor';
import { IDEAL_FIELDS, SHOWN, type EditorKind, type Shown } from '@quantus/circuit/model';
import { DrawLayer } from './figures/circuit/DrawLayer';
import { useFigureMarksContext } from './figures/circuit/FigureMarksContext';
import { FigureTools } from './figures/circuit/FigureTools';
import { InFigure } from './InFigure';
import { LearnerMarks, layMarks, marksLabels, marksReserved } from './figures/circuit/LearnerMarks';
import { useLearnT, useLocalized } from './texts';
import type { DrawnCircuit } from './worksheet/draw';
import type { Localized } from './texts';
import type { WorksheetFrame } from './worksheet/model';

interface Props {
  drawn: DrawnCircuit;
  onChange(next: DrawnCircuit): void;
  palette: EditorKind[];
  /** The frames to draw, for their labels. */
  frames: WorksheetFrame[];
  /** What the drawing asks beyond the usual (a cable's cores). */
  note?: Localized;
  onClose(): void;
}

/**
 * A27: the full Quantus editor in the figure's place, empty at first, with the parts the circuit has. The learner draws
 * the circuit, names its parts in their inspectors, and frames each real component, its label
 * chosen from the sheet's devices.
 */
export function DrawEditor({ drawn, onChange, palette, frames, note, onClose }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  const [shown, setShown] = useState<Shown>(SHOWN);
  // The figure's tools: the marks drawn here are on the parts the figure takes over once it is right.
  const marks = useFigureMarksContext();
  const laid = useMemo(() => (marks ? layMarks(marks.own, drawn.elements, null, marks.language) : null), [marks?.own, drawn.elements, marks?.language]);
  return (
    <InFigure id="draw-title" title={t('draw.title')} onClose={onClose}>
      <p className="learn-muted">{t('draw.help')}</p>
      {frames.length > 0 && (
        <p>
          {t('draw.frames', { list: frames.map((f) => t('draw.quoted', { label: local(f.label) })).join(', ') })}
        </p>
      )}
      {note && <p>{local(note)}</p>}
      {marks && <FigureTools tools={marks.tools} tool={marks.tool} onTool={marks.setTool} />}
      <div className="learn-circuit learn-build-editor">
        <CircuitEditor
          elements={drawn.elements}
          onChange={(elements) => onChange({ ...drawn, elements })}
          frames={drawn.frames}
          onFramesChange={(next) => onChange({ ...drawn, frames: next })}
          frameLabels={frames.map((f) => local(f.label))}
          palette={palette}
          fields={IDEAL_FIELDS}
          shown={shown}
          onShownChange={setShown}
          hide={{ shown: true }}
          overlay={
            marks && laid && (
              <>
                <LearnerMarks laid={laid} wrong={marks.wrong} />
                {marks.tool && <DrawLayer tool={marks.tool} onStroke={marks.strokeOn(drawn.elements, drawn.frames)} />}
              </>
            )
          }
          labels={laid ? marksLabels(laid) : undefined}
          reserved={laid ? marksReserved(laid) : undefined}
        />
      </div>
    </InFigure>
  );
}
