import { createPortal } from 'react-dom';
import { useMemo, useState } from 'react';
import { CircuitEditor } from '@quantus/circuit/CircuitEditor';
import { IDEAL_FIELDS, SHOWN, type EditorKind, type Shown } from '@quantus/circuit/model';
import { DrawLayer } from './DrawLayer';
import { useFigureMarksContext } from './FigureMarksContext';
import { FigureTools } from './FigureTools';
import { LearnerMarks, layMarks, marksLabels, marksReserved } from './LearnerMarks';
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
 * A27: the full Quantus editor, empty at first, with the parts the circuit has. The learner draws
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
  // In a portal: inside the station's form, Enter in any of the editor's fields would check the station.
  return createPortal(
    <div className="learn-overlay" role="dialog" aria-modal="true" aria-labelledby="draw-title" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="learn-dialog learn-build">
        <header className="learn-row">
          <h2 id="draw-title">{t('draw.title')}</h2>
          <button type="button" className="learn-primary" onClick={onClose}>
            {t('build.done')}
          </button>
        </header>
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
      </div>
    </div>,
    document.body,
  );
}
